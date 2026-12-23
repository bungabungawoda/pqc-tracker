# PQC Tracker Data

公开的后量子 TLS 密钥交换观察数据，由本仓库内的扫描器生成。

## 文件

- `data/latest.json`：最近一次完整观测。
- `data/history/YYYY/MM/DD.json`：按北京时间日期归档的观测。

GitHub Actions 每天运行扫描并提交数据。每次提交只包含当天归档和更新后的
`latest.json`。Workflow 使用 GitHub 自动提供的 `GITHUB_TOKEN`，不需要额外
配置 Token。

连续 3 次待判定的目标会暂停 GitHub 扫描，改由 Cloudflare Worker 边缘补扫；
这些目标在 `latest.json` 中沿用最近一次观测，不会从页面和历史中消失。
暂停 7 天后 GitHub 会重新尝试一次。

本机 pycron 每周更新一次 `data/keepalive.json`，让公开仓库保持活动，防止
GitHub 因长期没有仓库活动而禁用定时工作流。它不扫描网站，也不生成观测数据。

## 数据范围

数据表示 GitHub 托管 Runner 所在网络访问到的公开官网入口行为。它只观察
TLS 1.3 密钥交换 group，不验证证书签名，也不代表源站或企业整体安全能力。

梯队由原始 `verdict` 推导：

- 第一梯队：服务器优先选择 PQC。
- 第二梯队：支持 PQC，但依赖客户端顺序或证据不完整。
- 第三梯队：支持 TLS 1.3，但只观察到经典密钥交换。
- 第四梯队：未协商到 TLS 1.3，无法观察到混合 PQC 密钥交换。
- 待判定：阻塞、超时、失败或数据不足。

扫描器会先合并系统 DNS 与多个 DoH 解析器的 A / AAAA 记录，再对每个
IPv4 / IPv6 地址分别运行 A～E 五组探针。没有结果的地址不参与比例；全部有
结果的同梯队时保持该梯队，混合时取最高梯队加 0.5，得到 `1.5`、`2.5` 或
`3.5`。观测记录里的 `addresses` 保存每个地址的独立判定，供 Worker 重新校验
和页面展示比例。

Cloudflare Worker 会读取公开 JSON、重新校验并计算梯队，再写入自己的 D1。

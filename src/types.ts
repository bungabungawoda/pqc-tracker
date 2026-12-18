/**
 * 单个探针的输入：声明支持的 group 顺序，以及实际预发 key share 的 group。
 */
export interface ProbeSpec {
  name: string;
  groups: number[];
  shares: number[];
  retryHrr?: boolean;
}

/**
 * 单次探测的原始结果类型：
 * - server_hello：收到 TLS 1.3 ServerHello
 * - hrr：收到 HelloRetryRequest
 * - tls12：服务器选择 TLS 1.2 或更低
 * - alert：收到 TLS alert
 * - closed：连接在 ServerHello 前关闭
 * - timeout：任一阶段超时
 * - unreachable：DNS 解析失败、连接被拒绝或网络不可达
 * - blocked：运行时禁止连接
 * - error：其他错误
 */
export type ProbeKind =
  | "server_hello"
  | "hrr"
  | "tls12"
  | "alert"
  | "closed"
  | "timeout"
  | "unreachable"
  | "blocked"
  | "error";

export interface ProbeOutcome {
  kind: ProbeKind;
  selectedGroup?: number; // 服务器选中的 key exchange group
  selectedVersion?: number; // 选中的 TLS 版本（0x0304 = TLS 1.3）
  cipherSuite?: number;
  alertLevel?: number;
  alertDescription?: number;
  message?: string;
  latencyMs?: number;
}

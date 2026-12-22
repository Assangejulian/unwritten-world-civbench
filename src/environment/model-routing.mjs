// A router belongs to exactly one player worker. Never share history or cooldowns across seats.
import {apiRoutes, ModelApiError} from './model-api.mjs';

export class ModelRouter {
  constructor(config, seat, {now = Date.now, random = Math.random} = {}) {
    this.now = now;
    this.random = random;
    this.routes = apiRoutes(config).map((config, index) => ({config, index, failures:0, until:0}));
    this.offset = config.routing === 'round-robin' ? seat : null;
  }

  select(turn) {
    const n = this.routes.length;
    if (this.turn !== turn) {
      this.turn = turn;
      this.attempts = 0;
      this.current = null;
    }
    if (this.current && this.current.until <= this.now()) return this.current;
    const first = this.offset === null ? 0 : (this.offset + turn - 1) % n;
    const order = this.routes.slice(first).concat(this.routes.slice(0, first));
    const route = order.find(row => row.until <= this.now()) ||
      order.reduce((best, row) => row.until < best.until ? row : best);
    if (!Number.isFinite(route.until)) throw new ModelApiError('api_unavailable','所有线路均不可用，请检查接口配置。');
    this.current = route;
    return route;
  }

  success() {
    this.attempts = 0;
    this.current.failures = this.current.until = 0;
  }

  fail(error) {
    const route = this.current;
    const transient = /^api_(http_(408|425|429|5\d\d)|unreachable|timeout|stream_error|invalid_json|invalid_response|invalid_tools)$/.test(error.code);
    const backoff = Math.min(30000, 1000 * 2 ** Math.min(route.failures++, 5));
    route.until = transient ? this.now() + Math.max(error.retryAfterMs || 0, Math.round(backoff * (1 + this.random() * .25))) : Infinity;
    if (++this.attempts >= Math.max(7, this.routes.length * 2) || this.routes.every(row => !Number.isFinite(row.until))) throw error;
    const next = this.select(this.turn);
    const wait = Math.max(0, next.until - this.now());
    if (wait > 120000) throw new ModelApiError('api_cooldown', '服务商要求长时间等待。已暂停请求，可更换接口或稍后重新接入。');
    return {next, wait};
  }
}

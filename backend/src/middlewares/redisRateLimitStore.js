import { redisClient } from '../config/redis.js';

// express-rate-limit store backed by Redis so limits are shared across instances.
export class RedisRateLimitStore {
  constructor(prefix = 'rl:') { this.prefix = prefix; }
  init(options) { this.windowMs = options.windowMs; }
  async increment(key) {
    const k = this.prefix + key;
    const ttl = Math.ceil(this.windowMs / 1000);
    const res = await redisClient.multi().incr(k).expire(k, ttl, 'NX').exec();
    const totalHits = Number(res && res[0] && res[0][1] ? res[0][1] : 1);
    const pttl = await redisClient.pttl(k);
    return { totalHits, resetTime: new Date(Date.now() + (pttl > 0 ? pttl : this.windowMs)) };
  }
  async decrement(key) { await redisClient.decr(this.prefix + key); }
  async resetKey(key) { await redisClient.del(this.prefix + key); }
}
export default RedisRateLimitStore;

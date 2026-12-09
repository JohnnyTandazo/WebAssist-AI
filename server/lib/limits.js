'use strict';
const { HttpError } = require('./http');

/** Permite solo `max` tareas pesadas a la vez; con timeout y cancelacion. */
class Limiter {
  constructor(max = 1) {
    this.max = max;
    this.active = 0;
  }

  get busy() {
    return this.active >= this.max;
  }

  async run(fn, { timeoutMs, signal } = {}) {
    if (this.busy) {
      throw new HttpError(429, 'busy', 'Hay otra tarea en curso. Espera a que termine o cancelala.');
    }
    this.active++;
    const signals = [];
    if (timeoutMs) signals.push(AbortSignal.timeout(timeoutMs));
    if (signal) signals.push(signal);
    const combined = signals.length ? AbortSignal.any(signals) : undefined;
    try {
      return await fn(combined);
    } catch (err) {
      if (combined?.aborted) {
        const name = combined.reason?.name;
        if (name === 'TimeoutError') throw new HttpError(504, 'timeout', 'La tarea supero el tiempo maximo.');
        throw new HttpError(499, 'cancelled', 'Tarea cancelada.');
      }
      throw err;
    } finally {
      this.active--;
    }
  }
}

/** Tope diario de llamadas a proveedores externos (0 = sin limite). Evita consumos accidentales. */
class DailyQuota {
  constructor(max, now = () => new Date()) {
    this.max = max;
    this.now = now;
    this.day = '';
    this.used = 0;
  }

  roll() {
    const d = this.now().toISOString().slice(0, 10);
    if (d !== this.day) {
      this.day = d;
      this.used = 0;
    }
  }

  take(n = 1) {
    this.roll();
    if (this.max > 0 && this.used + n > this.max) {
      throw new HttpError(429, 'quota_exceeded', `Tope diario de ${this.max} llamadas externas alcanzado (EXTERNAL_DAILY_LIMIT).`);
    }
    this.used += n;
  }

  get usage() {
    this.roll();
    return { used: this.used, max: this.max };
  }
}

module.exports = { Limiter, DailyQuota };

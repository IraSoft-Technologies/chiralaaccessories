import { describe, expect, it } from "vitest";
import { computeAvailableStock } from "../src/services/inventory.service";

/**
 * Concurrency guard simulation mirroring PostgreSQL SELECT ... FOR UPDATE behavior.
 * Ensures two simultaneous checkouts for the last 1 unit can never oversell.
 *
 * When a live PostgreSQL instance is configured, run end-to-end DB concurrency
 * tests against reserveStockTx with RUN_DB_TESTS=true.
 */
class SerializedInventoryRow {
  constructor(
    public onHand: number,
    public reserved: number = 0
  ) {}

  private queue: Promise<void> = Promise.resolve();

  async tryReserve(qty: number): Promise<boolean> {
    let success = false;
    const next = this.queue.then(async () => {
      // Mirrors `SELECT ... FOR UPDATE` critical section
      await Promise.resolve();
      const avail = computeAvailableStock(this.onHand, this.reserved);
      if (avail >= qty) {
        this.reserved += qty;
        success = true;
      }
    });
    this.queue = next;
    await next;
    return success;
  }
}

describe("Atomic Inventory Reservation Concurrency", () => {
  it("prevents overselling when 10 customers concurrently buy the last item", async () => {
    const row = new SerializedInventoryRow(1, 0);
    const results = await Promise.all(
      Array.from({ length: 10 }, () => row.tryReserve(1))
    );
    const succeeded = results.filter(Boolean).length;
    const failed = results.filter((r) => !r).length;

    expect(succeeded).toBe(1);
    expect(failed).toBe(9);
    expect(row.reserved).toBe(1);
    expect(computeAvailableStock(row.onHand, row.reserved)).toBe(0);
  });

  it("allocates partial limited stock strictly up to cap", async () => {
    const row = new SerializedInventoryRow(5, 0);
    const results = await Promise.all(
      Array.from({ length: 6 }, () => row.tryReserve(2))
    );
    // Only 2 orders of qty=2 (4 total) fit in stock=5; 3rd through 6th fail cleanly
    expect(results.filter(Boolean).length).toBe(2);
    expect(row.reserved).toBe(4);
    expect(computeAvailableStock(row.onHand, row.reserved)).toBe(1);
  });
});

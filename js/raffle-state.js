/* Presentation metadata only. CURRENT and RAFFLE_NUMBER come from Sheets;
   never select, reorder, complete, or advance a raffle in the browser. */
((root, factory) => {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.RaffleState = api;
})(typeof window !== "undefined" ? window : globalThis, () => {
  "use strict";
  const present = (meta, field) => meta.has(field) && String(meta.get(field)).trim() !== "";
  function integer(value, field) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0) throw Error(`Invalid ${field}`);
    return n;
  }
  function boolean(value, field) {
    if (/^(true|verdadero|1)$/i.test(String(value).trim())) return true;
    if (/^(false|falso|0)$/i.test(String(value).trim())) return false;
    throw Error(`Invalid ${field}`);
  }
  function fromMeta(meta, current, raffleNumber) {
    const number = integer(raffleNumber,"RAFFLE_NUMBER");
    if (number < 1) throw Error("Invalid RAFFLE_NUMBER");
    const expectedSize = number <= 10 ? 5 : 4;
    const groupSize = present(meta,"RAFFLE_GROUP_SIZE")
      ? integer(meta.get("RAFFLE_GROUP_SIZE"),"RAFFLE_GROUP_SIZE") : expectedSize;
    if (groupSize !== expectedSize) throw Error("Raffle size conflicts with cash/snack rules");
    const count = current.length;
    if (count > groupSize || current.some(p => !String(p.name || "").trim() || !String(p.cert || "").trim()))
      throw Error("Invalid CURRENT participants");
    if (present(meta,"RAFFLE_PARTICIPANT_COUNT") && integer(meta.get("RAFFLE_PARTICIPANT_COUNT"),"RAFFLE_PARTICIPANT_COUNT") !== count)
      throw Error("Raffle count does not match CURRENT records");
    let prizeType = number <= 10 ? "CASH" : "SNACKS";
    if (present(meta,"RAFFLE_PRIZE_TYPE")) {
      const type = String(meta.get("RAFFLE_PRIZE_TYPE")).trim().toUpperCase();
      const normalized = type === "SNACK" ? "SNACKS" : type === "EFECTIVO" ? "CASH" : type;
      if (normalized !== prizeType) throw Error("Raffle prize conflicts with cash/snack rules");
    }
    // Legacy CURRENT is the first unchecked group, so completion defaults false.
    // An explicit completion flag/state is respected, never inferred from sales.
    let completed = present(meta,"RAFFLE_COMPLETED") && boolean(meta.get("RAFFLE_COMPLETED"),"RAFFLE_COMPLETED");
    if (present(meta,"RAFFLE_STATE")) {
      const state = String(meta.get("RAFFLE_STATE")).trim().toUpperCase().replace(/ /g,"_");
      if (!["IN_PROGRESS","READY","COMPLETED"].includes(state)) throw Error("Invalid RAFFLE_STATE");
      if (present(meta,"RAFFLE_COMPLETED") && completed !== (state === "COMPLETED")) throw Error("Conflicting completion metadata");
      completed = state === "COMPLETED";
      if (!completed && (state === "READY") !== (count === groupSize)) throw Error("Raffle state does not match CURRENT records");
    }
    const ready = !completed && count === groupSize;
    if (present(meta,"RAFFLE_READY") && boolean(meta.get("RAFFLE_READY"),"RAFFLE_READY") !== ready)
      throw Error("Raffle readiness does not match CURRENT/completion");
    const startSale = number <= 10 ? (number-1)*5+1 : 51+(number-11)*4;
    const endSale = startSale+groupSize-1;
    for (const [field, expected] of [["RAFFLE_START_SALE",startSale],["RAFFLE_END_SALE",endSale]]) {
      if (present(meta,field) && integer(meta.get(field),field) !== expected) throw Error(`Invalid ${field}`);
    }
    return {groupSize,prizeType,participantCount:count,ready,completed,
      state:completed?"COMPLETED":ready?"READY":"IN_PROGRESS",startSale,endSale,
      prizeLabel:prizeType === "CASH" ? "$500 MXN" : "Snacks"};
  }
  return Object.freeze({fromMeta});
});

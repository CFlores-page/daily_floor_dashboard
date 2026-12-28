// Replace the existing buildLatestSalesFeed_ function in the import project.
function buildLatestSalesFeed_(ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  const charges = ss.getSheetByName("CHARGES");
  const control = ss.getSheetByName("CONTROL");
  if (!charges || !control) throw new Error("Missing CHARGES or CONTROL sheet.");
  const last = charges.getLastRow();
  const count = Math.min(100, Math.max(0, last - 1));
  const rows = count ? charges.getRange(last - count + 1, 1, count, 21).getValues() : [];
  const feed = [];
  // Read backwards so the later sheet row wins timestamp ties.
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    const status = String(r[15] || "").trim().toUpperCase();
    if (!r[0] || !r[2] || !String(r[3] || "").trim() ||
        /IGNORE/i.test(r[20]) || !["BOOKED", "FOLLOW UP"].includes(status)) continue;
    if (r[10] === "" || !Number.isFinite(Number(r[10]))) continue;
    feed.push([r[0], r[3], r[2], r[9], Number(r[10]), status]);
  }
  const output = feed.sort((a,b) => b[0] - a[0]).slice(0,10);
  while (output.length < 10) output.push(["","","","","",""]);
  control.getRange("R9:W18").setValues(output);
  control.getRange("R9:R18").setNumberFormat("m/d/yyyy h:mm:ss");
  control.getRange("V9:V18").setNumberFormat("$#,##0.00");
}

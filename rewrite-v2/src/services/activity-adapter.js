// The native Activity bridge is deliberately isolated. No fake sensor data is accepted as real activity.
export async function readActivityBridge() {
  const bridge = globalThis.ZeldaActivity || globalThis.AndroidActivity || null;
  if (!bridge) return {connected:false,reason:"Δεν βρέθηκε ακόμη η γέφυρα Activity στο V2."};
  const method = bridge.getStepSummary || bridge.getSteps;
  if (typeof method !== "function") return {connected:false,reason:"Η διαθέσιμη γέφυρα δεν εκθέτει συμβατή μέθοδο βημάτων."};
  try { return {connected:true,data:await method.call(bridge)}; }
  catch (error) { return {connected:false,reason:error?.message||"Αποτυχία ανάγνωσης Activity."}; }
}

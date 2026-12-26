// Loaded into the Store's server before it starts, in place of Tranzila's API. The transaction with
// index 555 is a real charge of 120 shekels, and there are no others.
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith("https://api.tranzila.com/")) return realFetch(input, init);
  if (url.endsWith("/v2/handshake/create")) {
    return Response.json({ error_code: 0, message: "Success", thtk: "fake-lock" });
  }
  const { transaction_index: index } = JSON.parse(String(init?.body));
  const transaction = {
    index: "555",
    transaction_date: new Date().toISOString().slice(0, 10),
    amount: "120.00",
    currency: "1",
    processor_response_code: "000",
    authorization_number: "0012345",
    txn_type: "debit",
  };
  return Response.json({ transactions: index === 555 ? [transaction] : [] });
};

export {};

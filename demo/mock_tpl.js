(() => {
  const handlers = {};
  const provider = {
    isMetaMask: true,
    selectedAddress: "ADDR",
    chainId: "0xabe5",
    networkVersion: "44005",
    request: async ({ method, params }) => {
      if (method === "eth_requestAccounts" || method === "eth_accounts")
        return ["ADDR"];
      if (method === "eth_chainId") return "0xabe5";
      if (method === "net_version") return "44005";
      if (method === "wallet_switchEthereumChain" || method === "wallet_addEthereumChain")
        return null;
      if (method === "eth_unsubscribe") return true;
      if (method === "wallet_getCapabilities") return {};
      const res = await fetch("RPC", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params || [] }),
      });
      const j = await res.json();
      if (j.error) throw new Error(j.error.message || "rpc error");
      return j.result;
    },
    on: (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); },
    removeListener: (ev, fn) => {
      if (handlers[ev]) handlers[ev] = handlers[ev].filter(f => f !== fn);
    },
  };
  window.ethereum = provider;
  const announce = () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", {
    detail: Object.freeze({
      info: { uuid: "11111111-2222-3333-4444-555555555555", name: "Rabby",
              icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>", rdns: "io.rabby" },
      provider,
    }),
  }));
  window.addEventListener("eip6963:requestProvider", announce);
  announce();
})();

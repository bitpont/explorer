import { walletFunding } from "./wallet-funding";

describe("connected wallet funding", () => {
  it("requires explicit opt-in and Arbitrum One", () => {
    for (const setting of [undefined, "", "https://example.org"]) {
      expect(walletFunding(setting, 42161, 0, 1, false)).toBeNull();
    }
    expect(walletFunding("bitpont", 1, 0, 1, false)).toBeNull();
  });

  it("does not interpret missing data as a zero balance", () => {
    for (const amount of [null, NaN, -1, Infinity]) {
      expect(walletFunding("bitpont", 42161, amount, 0, true)).toBeNull();
      expect(walletFunding("bitpont", 42161, 0, amount, true)).toBeNull();
    }
  });

  it("prioritizes the gas warning even with no LPT", () => {
    for (const lpt of [0, 1]) {
      expect(walletFunding("bitpont", 42161, lpt, 0, true)?.href).toBe(
        "https://www.bitpont.com/bridge/ethereum/usdc/arbitrum/eth/#bridgeTicket"
      );
    }
  });

  it("offers a swap only with gas and exactly zero LPT", () => {
    expect(walletFunding("bitpont", 42161, 0, 1, false)?.href).toBe(
      "https://www.bitpont.com/swap/arbitrum/eth/lpt/#swap-workspace"
    );
    expect(walletFunding("bitpont", 42161, 1e-18, 1, false)).toBeNull();
    expect(walletFunding("bitpont", 42161, 0, 0, false)).toBeNull();
  });
});

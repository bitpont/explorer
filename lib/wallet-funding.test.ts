import { freshBalance, LOW_GAS_WEI, walletFunding } from "./wallet-funding";

const ready = {
  lpt: 0n,
  eth: LOW_GAS_WEI,
  ethereumLpt: 0n,
  ethereumUsdc: 100_000_000n,
  ethereumEth: 10_000_000_000_000_000n,
};

describe("connected wallet funding", () => {
  it("requires explicit opt-in and the connected Arbitrum One chain", () => {
    for (const setting of [undefined, "", "https://example.org"]) {
      expect(walletFunding(setting, 42161, ready)).toBeNull();
    }
    for (const chainId of [1, 421614, undefined]) {
      expect(walletFunding("bitpont", chainId, ready)).toBeNull();
    }
  });

  it("does not interpret missing or invalid data as a zero balance", () => {
    for (const amount of [null, -1n]) {
      expect(
        walletFunding("bitpont", 42161, { ...ready, lpt: amount }),
      ).toBeNull();
      expect(
        walletFunding("bitpont", 42161, { ...ready, eth: amount }),
      ).toBeNull();
    }
  });

  it("only offers bridge quote review for a verified zero gas balance with known positive source balances", () => {
    const zeroGas = { ...ready, eth: 0n };
    expect(walletFunding("bitpont", 42161, zeroGas)?.href).toBe(
      "https://www.bitpont.com/bridge/ethereum/usdc/arbitrum/eth/#bridgeTicket",
    );
    for (const amount of [null, 0n, -1n]) {
      expect(
        walletFunding("bitpont", 42161, { ...zeroGas, ethereumUsdc: amount }),
      ).toBeNull();
      expect(
        walletFunding("bitpont", 42161, { ...zeroGas, ethereumEth: amount }),
      ).toBeNull();
    }
    expect(walletFunding("bitpont", 42161, { ...ready, eth: 1n })).toBeNull();
  });

  it("only offers swap quote review with gas and exactly zero LPT on both networks", () => {
    expect(walletFunding("bitpont", 42161, ready)?.href).toBe(
      "https://www.bitpont.com/swap/arbitrum/eth/lpt/#swap-workspace",
    );
    expect(walletFunding("bitpont", 42161, { ...ready, lpt: 1n })).toBeNull();
    for (const amount of [null, 1n, -1n]) {
      expect(
        walletFunding("bitpont", 42161, { ...ready, ethereumLpt: amount }),
      ).toBeNull();
    }
    expect(
      walletFunding("bitpont", 42161, { ...ready, eth: LOW_GAS_WEI - 1n }),
    ).toBeNull();
  });

  it("preserves exact, nonnegative balance data and hides stale, failed and placeholder reads", () => {
    const query = {
      data: 0n,
      isSuccess: true,
      isFetching: false,
      isPlaceholderData: false,
      isStale: false,
    };
    expect(freshBalance(query)).toBe(0n);
    expect(freshBalance({ ...query, data: undefined })).toBeNull();
    expect(freshBalance({ ...query, isSuccess: false })).toBeNull();
    expect(freshBalance({ ...query, isFetching: true })).toBeNull();
    expect(freshBalance({ ...query, isPlaceholderData: true })).toBeNull();
    expect(freshBalance({ ...query, isStale: true })).toBeNull();
  });
});

/** The Explorer's existing low-gas warning threshold (not an execution quote). */
export const LOW_GAS_WEI = 200_000_000_000_000n;

/** Do not use cached, failed, or placeholder balances as evidence of a shortfall. */
export function freshBalance<T>(query: {
  data: T | undefined;
  isSuccess: boolean;
  isFetching: boolean;
  isPlaceholderData: boolean;
  isStale: boolean;
}): T | null {
  return query.isSuccess &&
    !query.isFetching &&
    !query.isPlaceholderData &&
    !query.isStale &&
    query.data != null
    ? query.data
    : null;
}

type FundingBalances = {
  lpt: bigint | null;
  eth: bigint | null;
  ethereumLpt: bigint | null;
  ethereumUsdc: bigint | null;
  ethereumEth: bigint | null;
};

/** Offer a quote review for the connected wallet, never a watched address. */
export function walletFunding(
  provider: string | undefined,
  chainId: number | undefined,
  balances: FundingBalances,
) {
  const { lpt, eth, ethereumLpt, ethereumUsdc, ethereumEth } = balances;
  if (
    provider !== "bitpont" ||
    chainId !== 42161 ||
    lpt == null ||
    eth == null ||
    lpt < 0n ||
    eth < 0n
  )
    return null;

  // A low-but-positive gas balance is not a verified transaction shortfall.
  // Show the bridge only for zero gas and a known source balance. The hosted
  // quote must still establish minimum input, fees, gas, and readiness.
  if (
    eth === 0n &&
    ethereumUsdc != null &&
    ethereumUsdc > 0n &&
    ethereumEth != null &&
    ethereumEth > 0n
  ) {
    return {
      label: "Review Ethereum USDC to Arbitrum ETH",
      href: "https://www.bitpont.com/bridge/ethereum/usdc/arbitrum/eth/#bridgeTicket",
    };
  }
  // Existing LPT on Ethereum can use the native Bridge LPT menu item.
  if (lpt === 0n && eth >= LOW_GAS_WEI && ethereumLpt === 0n) {
    return {
      label: "Review ETH to LPT on Arbitrum",
      href: "https://www.bitpont.com/swap/arbitrum/eth/lpt/#swap-workspace",
    };
  }
  return null;
}

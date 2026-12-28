/** Offer one external route for the connected wallet, never a watched address. */
export function walletFunding(
  provider: string | undefined,
  chainId: number,
  lpt: number | null,
  eth: number | null,
  lowGas: boolean
) {
  if (
    provider !== "bitpont" ||
    chainId !== 42161 ||
    lpt == null ||
    eth == null ||
    !Number.isFinite(lpt) ||
    !Number.isFinite(eth) ||
    lpt < 0 ||
    eth < 0
  )
    return null;

  // An Arbitrum swap itself needs gas. Offer a source-chain route first.
  if (lowGas) {
    return {
      label: "Ethereum USDC to Arbitrum ETH",
      href: "https://www.bitpont.com/bridge/ethereum/usdc/arbitrum/eth/#bridgeTicket",
    };
  }
  if (lpt === 0 && eth > 0) {
    return {
      label: "Swap ETH for LPT on Arbitrum",
      href: "https://www.bitpont.com/swap/arbitrum/eth/lpt/#swap-workspace",
    };
  }
  return null;
}

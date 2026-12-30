"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronDown,
  Copy,
  ExternalLink,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { erc20Abi } from "viem";
import { useBalance, useDisconnect, useReadContract } from "wagmi";

import { useBridge } from "@/components/bridge/context";
import { Avatar, useIdentity } from "@/components/identity";
import { AuthorizedWalletsDialog } from "@/components/staking/authorized-wallets";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Skeleton,
} from "@/components/ui/misc";
import { livepeerToken } from "@/lib/abis/LivepeerToken";
import { L1_LPT } from "@/lib/bridge/config";
import { useL1Lpt } from "@/lib/bridge/withdrawals";
import { cn } from "@/lib/cn";
import { L1_CHAIN, L2_CHAIN } from "@/lib/config";
import { formatToken, fromWei, shortAddress } from "@/lib/format";
import { useConnectWallet } from "@/lib/hooks/connect";
import { useThirdPartyBondersMenu } from "@/lib/hooks/queries";
import { useAddresses } from "@/lib/hooks/watchlist";
import { useProtocolContract } from "@/lib/staking/contracts";
import { freshBalance, LOW_GAS_WEI, walletFunding } from "@/lib/wallet-funding";

/**
 * A ghost button, like "New poll": same height, radius and type as the
 * header's buttons, with no outline, so the avatar carries it.
 */
const PILL =
  "inline-flex h-8 cursor-pointer items-center gap-2 rounded-sm pr-2.5 pl-1.5 text-sm font-medium transition-colors outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-green-bright/40 aria-expanded:bg-hover";

/** Under this, ETH on Arbitrum may not cover a transaction's gas. */
const LOW_GAS_ETH = 0.0002;

/**
 * What the wallet holds, wherever you are in the app: LPT to delegate, and
 * ETH on Arbitrum for gas, which nothing works without. LPT on Ethereum is
 * named on the Bridge item, the one thing to do with it.
 */
function WalletBalances({
  address,
  chainId,
}: {
  address: string;
  chainId: number | undefined;
}) {
  const token = useProtocolContract("LivepeerToken");
  const addr = address as `0x${string}`;
  const lptQuery = useReadContract({
    address: token,
    abi: livepeerToken,
    functionName: "balanceOf",
    args: [addr],
    chainId: L2_CHAIN.id,
    query: { enabled: Boolean(token), staleTime: 60_000 },
  });
  const ethQuery = useBalance({
    address: addr,
    chainId: L2_CHAIN.id,
    query: { staleTime: 60_000 },
  });
  const lptWei = lptQuery.data;
  const eth = ethQuery.data;
  const lpt = lptWei != null ? fromWei(lptWei as bigint) : null;
  const ethAmount = eth ? fromWei(eth.value) : null;
  const lowGas = ethAmount != null && ethAmount < LOW_GAS_ETH;
  const provider = process.env.NEXT_PUBLIC_WALLET_FUNDING;
  const enabled = provider === "bitpont" && chainId === L2_CHAIN.id;
  const currentLpt = token ? freshBalance(lptQuery) : null;
  const currentEth = freshBalance(ethQuery)?.value ?? null;
  // Additional source reads are opt-in and only needed for a possible route.
  const checkBridge = enabled && currentLpt != null && currentEth === 0n;
  const checkSwap =
    enabled &&
    currentLpt === 0n &&
    currentEth != null &&
    currentEth >= LOW_GAS_WEI;
  const ethereumLpt = useReadContract({
    address: L1_LPT,
    abi: livepeerToken,
    functionName: "balanceOf",
    args: [addr],
    chainId: L1_CHAIN.id,
    query: { enabled: checkSwap, staleTime: 60_000 },
  });
  const ethereumUsdc = useReadContract({
    address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [addr],
    chainId: L1_CHAIN.id,
    query: { enabled: checkBridge, staleTime: 60_000 },
  });
  const ethereumEth = useBalance({
    address: addr,
    chainId: L1_CHAIN.id,
    query: { enabled: checkBridge, staleTime: 60_000 },
  });
  const funding = walletFunding(provider, chainId, {
    lpt: currentLpt,
    eth: currentEth,
    ethereumLpt: checkSwap ? freshBalance(ethereumLpt) : null,
    ethereumUsdc: checkBridge ? freshBalance(ethereumUsdc) : null,
    ethereumEth: checkBridge
      ? (freshBalance(ethereumEth)?.value ?? null)
      : null,
  });
  // One figure per token, the network under it.
  const figure = (
    unit: string,
    value: number | null,
    note: React.ReactNode,
    warn = false,
  ) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      {value == null ? (
        <Skeleton className="my-0.5 h-5 w-20" />
      ) : (
        <span
          className={cn(
            "truncate text-[18px] leading-6 font-medium tracking-[-0.01em] tabular-nums",
            warn && "text-warm",
          )}
          title={warn ? "Low: may not cover gas on Arbitrum" : undefined}
        >
          {formatToken(value)}{" "}
          <span className="text-ui-caption font-normal text-muted-foreground">
            {unit}
          </span>
        </span>
      )}
      <span className="text-ui-caption text-subtle-foreground">{note}</span>
    </div>
  );
  return (
    // The menu items' inset (px-2.5), so figures and icons share an edge.
    <div className="grid grid-cols-2 gap-3 px-2.5 pt-1 pb-2">
      {figure("LPT", lpt, "On Arbitrum")}
      {figure("ETH", ethAmount, "For gas", lowGas)}
      {funding && (
        <MenuPrimitive.LinkItem
          href={funding.href}
          target="_blank"
          rel="noopener noreferrer"
          closeOnClick
          className="col-span-2 flex items-center justify-between gap-2 rounded-md p-1 text-ui-body outline-none data-highlighted:bg-hover"
        >
          <span>
            {funding.label}
            <span className="block text-ui-caption text-muted-foreground">
              Bitpont (external, new tab) may earn fees. Check availability,
              minimum received and total costs before approving. Fund your own
              wallet, then refresh Explorer and recheck balances.
            </span>
          </span>
          <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
        </MenuPrimitive.LinkItem>
      )}
    </div>
  );
}

/** The wallet at the top of its menu: who, and its address. */
function Identity({
  address,
  name,
  avatar,
  onCopy,
}: {
  address: string;
  name: string | null | undefined;
  avatar: string | null;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5 px-2.5 pt-2 pb-2">
      {/* Sized to the lines beside it: two with a name, one without. */}
      <Avatar address={address} src={avatar} size={name ? 32 : 28} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Without a name, the address once, not twice. */}
        {name && (
          <span className="truncate text-ui-body font-medium text-foreground">
            {name}
          </span>
        )}
        <span
          className={cn(
            "font-mono",
            // Without a name, the address is its name: named size.
            name
              ? "text-[12px] text-subtle-foreground"
              : "text-[13px] font-medium text-foreground",
          )}
        >
          {shortAddress(address)}
        </span>
      </div>
      <button
        type="button"
        onClick={onCopy}
        aria-label="Copy address"
        title="Copy address"
        // Pulled out by its padding: the icon ends where the items' text does.
        className="-mr-[7px] flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-subtle-foreground outline-none transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-green-bright/40"
      >
        <Copy className="size-3.5" />
      </button>
    </div>
  );
}

function Connected({
  address,
  chainId,
  onSwitch,
}: {
  address: string;
  chainId: number | undefined;
  onSwitch: () => void;
}) {
  const router = useRouter();
  const { disconnect } = useDisconnect();
  const { bridge } = useBridge();
  const addresses = useMemo(() => [address], [address]);
  const onEthereum = useL1Lpt(addresses).get(address);
  const { name, avatar } = useIdentity(address);
  const { list } = useAddresses();
  const label = list.find((w) => w.address === address.toLowerCase())?.label;
  // Always offered here, so a wallet that will receive stake has somewhere
  // to start. Opening the menu asks for the list again while it's empty.
  const { onOpenChange } = useThirdPartyBondersMenu(address);
  const [showAuthorized, setShowAuthorized] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      toast.success("Address copied");
    } catch {
      // clipboard blocked
    }
  };

  return (
    <>
      <Menu onOpenChange={onOpenChange}>
        <MenuTrigger
          render={<button type="button" className={PILL} />}
          aria-label={`Connected as ${label ?? name ?? address}`}
        >
          <span className="relative inline-flex">
            <Avatar address={address} src={avatar} size={20} />
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border-[1.5px] border-background bg-green-fill"
            />
          </span>
          <span className="max-w-[10rem] truncate text-foreground">
            {label ?? name ?? (
              <span className="font-mono text-[12px]">
                {shortAddress(address)}
              </span>
            )}
          </span>
          <ChevronDown className="size-3 text-subtle-foreground" />
        </MenuTrigger>
        <MenuContent align="end" className="w-72">
          {/* The wallet itself; what to do with it, under a divider. */}
          <Identity
            address={address}
            name={label ?? name}
            avatar={avatar}
            onCopy={copy}
          />
          <WalletBalances
            key={address + ":" + chainId}
            address={address}
            chainId={chainId}
          />
          <MenuSeparator />
          {/* Starts where the LPT is: from Ethereum if there's some there,
            which it names, since that's what it would bridge. */}
          <MenuItem onClick={() => bridge(address)}>
            <ArrowLeftRight /> Bridge LPT
            {onEthereum != null && (
              <span className="ml-auto text-ui-caption text-muted-foreground tabular-nums">
                {formatToken(onEthereum)} on Ethereum
              </span>
            )}
          </MenuItem>
          <MenuItem onClick={() => router.push(`/accounts/${address}`)}>
            <UserRound /> View account
          </MenuItem>
          <MenuItem onClick={() => setShowAuthorized(true)}>
            <ShieldCheck /> Manage authorized wallets
          </MenuItem>
          <MenuSeparator />
          <MenuItem onClick={onSwitch}>
            <RefreshCw /> Switch wallet
          </MenuItem>
          <MenuItem onClick={() => disconnect()}>
            <LogOut /> Disconnect
          </MenuItem>
        </MenuContent>
      </Menu>
      <AuthorizedWalletsDialog
        account={address}
        name={label ?? name ?? undefined}
        open={showAuthorized}
        onOpenChange={setShowAuthorized}
      />
    </>
  );
}

/**
 * The wallet you'd sign with, top right on desktop, apart from the sidebar's
 * switcher, which picks what the portfolio shows. With nothing connected,
 * it offers to connect, so the header is never one-sided.
 */
export function ConnectedPill() {
  // Switching disconnects first, then opens the connect screen. Held here,
  // not in Connected: disconnecting unmounts Connected, which would drop
  // the second step and leave you simply disconnected.
  const switchWallet = useConnectWallet();
  return (
    <ConnectButton.Custom>
      {({ account, chain, openChainModal, openConnectModal, mounted }) => {
        if (!mounted) return <div className="h-8" aria-hidden="true" />;
        if (!account) {
          return (
            <button
              type="button"
              onClick={openConnectModal}
              className={`${PILL} pl-2.5 text-foreground`}
            >
              <Wallet className="size-3.5 text-subtle-foreground" /> Connect
              wallet
            </button>
          );
        }
        if (chain?.unsupported) {
          return (
            <button
              type="button"
              onClick={openChainModal}
              className={`${PILL} pl-2.5 text-warm`}
            >
              <AlertTriangle className="size-3.5" /> Switch to Arbitrum
            </button>
          );
        }
        return (
          <Connected
            address={account.address}
            chainId={chain?.id}
            onSwitch={switchWallet}
          />
        );
      }}
    </ConnectButton.Custom>
  );
}

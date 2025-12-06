"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export default function WalletButton() {
  const { publicKey } = useWallet();

  return (
    <div className="flex items-center gap-3">
      {publicKey && (
        <span className="text-vault-muted text-sm hidden sm:block">
          {publicKey.toBase58().slice(0, 4)}...{publicKey.toBase58().slice(-4)}
        </span>
      )}
      <WalletMultiButton className="!bg-vault-accent hover:!bg-vault-accentHover !rounded-lg !h-10 !font-mono !text-sm" />
    </div>
  );
}



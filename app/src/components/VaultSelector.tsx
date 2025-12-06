"use client";

import { useState, useEffect } from "react";
import { PublicKey } from "@solana/web3.js";
import {
  VaultAccount,
  fetchAllVaults,
  fetchVaultByMint,
  getConnection,
} from "@/lib/program";

interface VaultWithPubkey {
  pubkey: PublicKey;
  account: VaultAccount;
}

interface Props {
  selectedVault: VaultWithPubkey | null;
  onSelectVault: (vault: VaultWithPubkey | null) => void;
}

export default function VaultSelector({ selectedVault, onSelectVault }: Props) {
  const [vaults, setVaults] = useState<VaultWithPubkey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [manualMint, setManualMint] = useState("");
  const [manualLoading, setManualLoading] = useState(false);

  useEffect(() => {
    async function loadVaults() {
      try {
        setLoading(true);
        setError(null);
        const connection = getConnection();
        const fetchedVaults = await fetchAllVaults(connection);
        setVaults(fetchedVaults);

        // Auto-select first vault if none selected
        if (fetchedVaults.length > 0 && !selectedVault) {
          onSelectVault(fetchedVaults[0]);
        }
      } catch (err) {
        console.error("Failed to fetch vaults:", err);
        // Don't show error - allow manual lookup instead
      } finally {
        setLoading(false);
      }
    }

    loadVaults();
  }, []);

  async function handleManualLookup() {
    if (!manualMint) return;

    try {
      setManualLoading(true);
      setError(null);
      const connection = getConnection();
      const mintPubkey = new PublicKey(manualMint);
      const vault = await fetchVaultByMint(connection, mintPubkey);

      if (vault) {
        // Add to list if not already there
        if (!vaults.find((v) => v.pubkey.equals(vault.pubkey))) {
          setVaults((prev) => [...prev, vault]);
        }
        onSelectVault(vault);
        setManualMint("");
      } else {
        setError("No vault found for this token mint");
      }
    } catch (err: any) {
      console.error("Manual lookup failed:", err);
      setError("Invalid mint address or vault not found");
    } finally {
      setManualLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-vault-card border border-vault-border rounded-xl p-6">
        <div className="animate-pulse flex items-center gap-3">
          <div className="w-10 h-10 bg-vault-border rounded-lg" />
          <div className="flex-1">
            <div className="h-4 bg-vault-border rounded w-24 mb-2" />
            <div className="h-3 bg-vault-border rounded w-32" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-vault-card border border-vault-border rounded-xl p-4">
      <label className="block text-vault-muted text-sm mb-3">Select Vault</label>

      {/* Vault List */}
      {vaults.length > 0 && (
        <div className="space-y-2 mb-4">
          {vaults.map((vault) => (
            <button
              key={vault.pubkey.toBase58()}
              onClick={() => onSelectVault(vault)}
              className={`w-full p-4 rounded-lg border transition-all text-left ${
                selectedVault?.pubkey.equals(vault.pubkey)
                  ? "border-vault-accent bg-vault-accent/10"
                  : "border-vault-border hover:border-vault-muted"
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">
                    {vault.account.tokenMint.toBase58().slice(0, 8)}...
                  </p>
                  <p className="text-vault-muted text-sm mt-1">
                    TVL: {(vault.account.totalDeposits.toNumber() / 1e6).toFixed(2)} tokens
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-vault-accent text-sm">
                    {(vault.account.adminCommissionBps / 100).toFixed(1)}% fee
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Manual Lookup */}
      <div className="border-t border-vault-border pt-4 mt-4">
        <p className="text-vault-muted text-sm mb-2">
          {vaults.length === 0
            ? "Enter token mint to find vault:"
            : "Or lookup by token mint:"}
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={manualMint}
            onChange={(e) => setManualMint(e.target.value)}
            placeholder="Token mint address..."
            className="flex-1 bg-vault-bg border border-vault-border rounded-lg px-3 py-2 text-sm text-vault-text placeholder-vault-muted focus:outline-none focus:border-vault-accent font-mono"
            disabled={manualLoading}
          />
          <button
            onClick={handleManualLookup}
            disabled={!manualMint || manualLoading}
            className="px-4 py-2 bg-vault-accent hover:bg-vault-accentHover disabled:bg-vault-border text-vault-bg text-sm font-medium rounded-lg transition-colors"
          >
            {manualLoading ? "..." : "Find"}
          </button>
        </div>
        {error && <p className="text-red-400 text-xs mt-2">{error}</p>}
      </div>
    </div>
  );
}


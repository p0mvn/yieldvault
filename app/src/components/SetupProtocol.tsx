"use client";

import { useState, useEffect } from "react";
import { useWallet, useConnection, useAnchorWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { AnchorProvider, Program, BN } from "@coral-xyz/anchor";
import {
  VaultConfigAccount,
  fetchVaultConfig,
  getVaultConfigPda,
  getConnection,
} from "@/lib/program";
import { PROGRAM_ID } from "@/lib/config";
import idl from "@/lib/idl.json";

interface Props {
  onConfigChange: () => void;
}

export default function SetupProtocol({ onConfigChange }: Props) {
  const { publicKey } = useWallet();
  const anchorWallet = useAnchorWallet();
  const { connection } = useConnection();
  const [config, setConfig] = useState<VaultConfigAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [newMint, setNewMint] = useState("");

  // Create Anchor program instance
  function getProgram(): any {
    if (!anchorWallet) return null;
    const provider = new AnchorProvider(connection, anchorWallet, {
      commitment: "confirmed",
    });
    return new Program(idl as any, provider);
  }

  useEffect(() => {
    loadConfig();
  }, []);

  async function loadConfig() {
    try {
      setLoading(true);
      const conn = getConnection();
      const configData = await fetchVaultConfig(conn);
      setConfig(configData);
    } catch (err) {
      console.error("Failed to load config:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleInitializeConfig() {
    if (!publicKey || !anchorWallet) return;

    try {
      setActionLoading("init");
      setError(null);
      setSuccess(null);

      const program = getProgram();
      if (!program) throw new Error("Program not initialized");

      const [vaultConfigPda] = getVaultConfigPda();

      // Use Anchor to call the instruction
      const tx = await program.methods
        .initializeConfig([]) // Empty initial mints
        .accounts({
          superAdmin: publicKey,
          vaultConfig: vaultConfigPda,
        })
        .rpc();

      console.log("Initialize config tx:", tx);

      setSuccess("Protocol initialized! You are now the super admin.");
      await loadConfig();
      onConfigChange();
    } catch (err: any) {
      console.error("Initialize config failed:", err);
      const errorMsg = err.logs ? err.logs.join("\n") : err.message;
      setError(errorMsg || "Failed to initialize protocol");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleAddToWhitelist() {
    if (!publicKey || !newMint || !anchorWallet) return;

    try {
      setActionLoading("whitelist");
      setError(null);
      setSuccess(null);

      const program = getProgram();
      if (!program) throw new Error("Program not initialized");

      const mintPubkey = new PublicKey(newMint);
      const [vaultConfigPda] = getVaultConfigPda();

      // Use Anchor to call the instruction
      const tx = await program.methods
        .updateWhitelist(mintPubkey, { add: {} })
        .accounts({
          superAdmin: publicKey,
          vaultConfig: vaultConfigPda,
        })
        .rpc();

      console.log("Add to whitelist tx:", tx);

      setNewMint("");
      setSuccess("Token added to whitelist!");
      await loadConfig();
      onConfigChange();
    } catch (err: any) {
      console.error("Add to whitelist failed:", err);
      const errorMsg = err.logs ? err.logs.join("\n") : err.message;
      setError(errorMsg || "Failed to add token to whitelist");
    } finally {
      setActionLoading(null);
    }
  }

  if (loading) {
    return (
      <div className="bg-vault-card border border-vault-border rounded-xl p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-vault-border rounded w-48" />
          <div className="h-4 bg-vault-border rounded w-32" />
        </div>
      </div>
    );
  }

  // Config doesn't exist - show initialize button
  if (!config) {
    return (
      <div className="bg-vault-card border border-vault-border rounded-xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-yellow-500/20 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-yellow-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <div>
            <p className="font-semibold">Protocol Not Initialized</p>
            <p className="text-vault-muted text-sm">
              Initialize to become the super admin
            </p>
          </div>
        </div>

        {!publicKey ? (
          <p className="text-vault-muted text-center py-4">
            Connect wallet to initialize
          </p>
        ) : (
          <button
            onClick={handleInitializeConfig}
            disabled={actionLoading === "init"}
            className="w-full bg-vault-accent hover:bg-vault-accentHover disabled:bg-vault-border text-vault-bg font-semibold py-3 rounded-lg transition-colors"
          >
            {actionLoading === "init" ? "Initializing..." : "Initialize Protocol"}
          </button>
        )}

        {error && (
          <p className="text-red-400 text-sm mt-4 bg-red-400/10 rounded-lg px-4 py-2">
            {error}
          </p>
        )}
      </div>
    );
  }

  const isSuperAdmin = publicKey?.equals(config.superAdmin);

  return (
    <div className="space-y-6">
      {/* Config Status */}
      <div
        className={`bg-vault-card border rounded-xl p-6 ${
          isSuperAdmin ? "border-vault-accent/50" : "border-vault-border"
        }`}
      >
        <div className="flex items-center gap-3 mb-4">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center ${
              isSuperAdmin ? "bg-vault-accent/20" : "bg-vault-border"
            }`}
          >
            <svg
              className={`w-5 h-5 ${
                isSuperAdmin ? "text-vault-accent" : "text-vault-muted"
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <div>
            <p
              className={`font-semibold ${
                isSuperAdmin ? "text-vault-accent" : "text-vault-text"
              }`}
            >
              Protocol Active
            </p>
            <p className="text-vault-muted text-sm">
              {isSuperAdmin
                ? "You are the super admin"
                : "You can still create vaults for whitelisted tokens"}
            </p>
          </div>
        </div>

        <div className="bg-vault-bg rounded-lg p-4 mb-4">
          <p className="text-vault-muted text-xs mb-1">Super Admin</p>
          <p className="font-mono text-sm break-all">
            {config.superAdmin.toBase58()}
          </p>
        </div>

        {/* Whitelisted Tokens */}
        <div>
          <p className="text-vault-muted text-sm mb-2">
            Whitelisted Tokens ({config.whitelistedMints.length})
          </p>
          {config.whitelistedMints.length === 0 ? (
            <p className="text-vault-muted text-sm bg-vault-bg rounded-lg p-4">
              No tokens whitelisted yet
            </p>
          ) : (
            <div className="space-y-2">
              {config.whitelistedMints.map((mint) => (
                <div
                  key={mint.toBase58()}
                  className="bg-vault-bg rounded-lg p-3 font-mono text-sm break-all"
                >
                  {mint.toBase58()}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add to Whitelist (super admin only) */}
      {isSuperAdmin && (
        <div className="bg-vault-card border border-vault-border rounded-xl p-6">
          <h3 className="font-semibold mb-4">Add Token to Whitelist</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-vault-muted text-sm mb-2">
                Token Mint Address
              </label>
              <input
                type="text"
                value={newMint}
                onChange={(e) => setNewMint(e.target.value)}
                placeholder="Enter token mint pubkey..."
                className="w-full bg-vault-bg border border-vault-border rounded-lg px-4 py-3 text-vault-text placeholder-vault-muted focus:outline-none focus:border-vault-accent font-mono text-sm"
                disabled={actionLoading === "whitelist"}
              />
            </div>
            <button
              onClick={handleAddToWhitelist}
              disabled={!newMint || actionLoading === "whitelist"}
              className="w-full bg-vault-accent hover:bg-vault-accentHover disabled:bg-vault-border disabled:cursor-not-allowed text-vault-bg font-semibold py-3 rounded-lg transition-colors"
            >
              {actionLoading === "whitelist" ? "Adding..." : "Add to Whitelist"}
            </button>
          </div>
        </div>
      )}

      {/* Status Messages */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/50 rounded-xl p-4">
          <p className="text-red-400">{error}</p>
        </div>
      )}
      {success && (
        <div className="bg-vault-accent/10 border border-vault-accent/50 rounded-xl p-4">
          <p className="text-vault-accent">{success}</p>
        </div>
      )}
    </div>
  );
}


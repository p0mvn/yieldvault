use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::constants::{VAULT_CONFIG_SEED, VAULT_SEED, VAULT_TOKEN_ACCOUNT_SEED, INITIAL_YIELD_INDEX, MAX_ADMIN_COMMISSION_BPS};
use crate::state::{VaultConfig, Vault};
use crate::errors::YieldVaultError;

#[derive(Accounts)]
pub struct InitializeVault<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    
    #[account(
        seeds = [VAULT_CONFIG_SEED],
        bump = vault_config.bump,
        constraint = vault_config.is_mint_whitelisted(&token_mint.key()) @ YieldVaultError::MintNotWhitelisted
    )]
    pub vault_config: Account<'info, VaultConfig>,
    
    /// The token mint for this vault (must be whitelisted)
    pub token_mint: Account<'info, Mint>,
    
    #[account(
        init,
        payer = admin,
        space = 8 + Vault::INIT_SPACE,
        seeds = [VAULT_SEED, token_mint.key().as_ref()],
        bump,
    )]
    pub vault: Account<'info, Vault>,
    
    #[account(
        init,
        payer = admin,
        token::mint = token_mint,
        token::authority = vault,
        seeds = [VAULT_TOKEN_ACCOUNT_SEED, vault.key().as_ref()],
        bump,
    )]
    pub vault_token_account: Account<'info, TokenAccount>,
    
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn initialize_vault_handler(ctx: Context<InitializeVault>, admin_commission_bps: u16) -> Result<()> {
    require!(
        admin_commission_bps <= MAX_ADMIN_COMMISSION_BPS,
        YieldVaultError::CommissionTooHigh
    );
    
    let vault = &mut ctx.accounts.vault;
    
    vault.admin = ctx.accounts.admin.key();
    vault.token_mint = ctx.accounts.token_mint.key();
    vault.vault_token_account = ctx.accounts.vault_token_account.key();
    vault.total_deposits = 0;
    vault.yield_index = INITIAL_YIELD_INDEX;
    vault.admin_commission_bps = admin_commission_bps;
    vault.pending_admin_commission = 0;
    vault.kamino_reserve = None;
    vault.deployed_to_kamino = 0;
    vault.kamino_collateral_account = None;
    vault.bump = ctx.bumps.vault;
    
    msg!(
        "Initialized vault for mint {} with {}bps commission",
        ctx.accounts.token_mint.key(),
        admin_commission_bps
    );
    
    Ok(())
}


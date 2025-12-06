use anchor_lang::prelude::*;
use anchor_spl::token::{Token, TokenAccount};

use crate::constants::{VAULT_SEED, VAULT_TOKEN_ACCOUNT_SEED};
use crate::state::Vault;
use crate::errors::YieldVaultError;
use crate::kamino_cpi::{self, DepositReserveLiquidityAccounts, KLEND_PROGRAM_ID};

#[derive(Accounts)]
pub struct DeployToKamino<'info> {
    #[account(
        constraint = admin.key() == vault.admin @ YieldVaultError::UnauthorizedVaultAdmin
    )]
    pub admin: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.token_mint.as_ref()],
        bump = vault.bump,
        constraint = vault.kamino_reserve.is_some() @ YieldVaultError::KaminoReserveNotSet,
    )]
    pub vault: Account<'info, Vault>,
    
    /// Vault's token account (source of liquidity)
    #[account(
        mut,
        seeds = [VAULT_TOKEN_ACCOUNT_SEED, vault.key().as_ref()],
        bump,
        constraint = vault_token_account.key() == vault.vault_token_account,
    )]
    pub vault_token_account: Account<'info, TokenAccount>,
    
    /// Kamino collateral token account (receives cTokens)
    /// This should be initialized before first deploy
    #[account(mut)]
    pub kamino_collateral_account: Account<'info, TokenAccount>,
    
    /// CHECK: Kamino reserve account - validated by Kamino program
    #[account(
        mut,
        constraint = Some(kamino_reserve.key()) == vault.kamino_reserve @ YieldVaultError::InvalidKaminoReserve
    )]
    pub kamino_reserve: UncheckedAccount<'info>,
    
    /// CHECK: Kamino reserve liquidity supply - validated by Kamino program
    #[account(mut)]
    pub reserve_liquidity_supply: UncheckedAccount<'info>,
    
    /// CHECK: Kamino reserve collateral mint - validated by Kamino program
    #[account(mut)]
    pub reserve_collateral_mint: UncheckedAccount<'info>,
    
    /// CHECK: Kamino lending market - validated by Kamino program
    pub lending_market: UncheckedAccount<'info>,
    
    /// CHECK: Kamino lending market authority - validated by Kamino program
    pub lending_market_authority: UncheckedAccount<'info>,
    
    /// CHECK: Kamino kLend program
    #[account(
        constraint = klend_program.key() == KLEND_PROGRAM_ID @ YieldVaultError::KaminoCpiFailed
    )]
    pub klend_program: UncheckedAccount<'info>,
    
    pub token_program: Program<'info, Token>,
}

pub fn deploy_to_kamino_handler(ctx: Context<DeployToKamino>, amount: u64) -> Result<()> {
    require!(amount > 0, YieldVaultError::ZeroDeposit);
    
    let vault = &mut ctx.accounts.vault;
    let idle_balance = ctx.accounts.vault_token_account.amount;
    
    require!(
        idle_balance >= amount,
        YieldVaultError::InsufficientIdleFunds
    );
    
    // Build signer seeds for vault PDA
    let token_mint = vault.token_mint;
    let bump = vault.bump;
    let seeds = &[
        VAULT_SEED,
        token_mint.as_ref(),
        &[bump],
    ];
    let signer_seeds = &[&seeds[..]];
    
    // Perform CPI to Kamino
    let cpi_accounts = DepositReserveLiquidityAccounts {
        owner: vault.to_account_info(),
        source_liquidity: ctx.accounts.vault_token_account.to_account_info(),
        destination_collateral: ctx.accounts.kamino_collateral_account.to_account_info(),
        reserve: ctx.accounts.kamino_reserve.to_account_info(),
        reserve_liquidity_supply: ctx.accounts.reserve_liquidity_supply.to_account_info(),
        reserve_collateral_mint: ctx.accounts.reserve_collateral_mint.to_account_info(),
        lending_market: ctx.accounts.lending_market.to_account_info(),
        lending_market_authority: ctx.accounts.lending_market_authority.to_account_info(),
        token_program: ctx.accounts.token_program.to_account_info(),
        klend_program: ctx.accounts.klend_program.to_account_info(),
    };
    
    kamino_cpi::deposit_reserve_liquidity(cpi_accounts, amount, signer_seeds)?;
    
    // Update vault state
    vault.deployed_to_kamino = vault.deployed_to_kamino.saturating_add(amount);
    
    // Update collateral account reference if not set
    if vault.kamino_collateral_account.is_none() {
        vault.kamino_collateral_account = Some(ctx.accounts.kamino_collateral_account.key());
    }
    
    msg!(
        "Deployed {} tokens to Kamino. Total deployed: {}",
        amount,
        vault.deployed_to_kamino
    );
    
    Ok(())
}


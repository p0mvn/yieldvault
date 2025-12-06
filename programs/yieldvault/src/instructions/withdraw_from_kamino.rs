use anchor_lang::prelude::*;
use anchor_spl::token::{Token, TokenAccount};

use crate::constants::VAULT_SEED;
use crate::state::Vault;
use crate::errors::YieldVaultError;
use crate::kamino_cpi::{self, RedeemReserveCollateralAccounts, KLEND_PROGRAM_ID};

#[derive(Accounts)]
pub struct WithdrawFromKamino<'info> {
    #[account(
        constraint = admin.key() == vault.admin @ YieldVaultError::UnauthorizedVaultAdmin
    )]
    pub admin: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.token_mint.as_ref()],
        bump = vault.bump,
        constraint = vault.kamino_reserve.is_some() @ YieldVaultError::KaminoReserveNotSet,
        constraint = vault.kamino_collateral_account.is_some() @ YieldVaultError::KaminoReserveNotSet,
    )]
    pub vault: Account<'info, Vault>,
    
    /// Vault's token account (destination for liquidity)
    #[account(
        mut,
        constraint = vault_token_account.key() == vault.vault_token_account,
    )]
    pub vault_token_account: Account<'info, TokenAccount>,
    
    /// Kamino collateral token account (source of cTokens to redeem)
    #[account(
        mut,
        constraint = Some(kamino_collateral_account.key()) == vault.kamino_collateral_account,
    )]
    pub kamino_collateral_account: Account<'info, TokenAccount>,
    
    /// CHECK: Kamino reserve account - validated by Kamino program
    #[account(
        mut,
        constraint = Some(kamino_reserve.key()) == vault.kamino_reserve @ YieldVaultError::InvalidKaminoReserve
    )]
    pub kamino_reserve: UncheckedAccount<'info>,
    
    /// CHECK: Kamino reserve collateral mint - validated by Kamino program
    #[account(mut)]
    pub reserve_collateral_mint: UncheckedAccount<'info>,
    
    /// CHECK: Kamino reserve liquidity supply - validated by Kamino program
    #[account(mut)]
    pub reserve_liquidity_supply: UncheckedAccount<'info>,
    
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

pub fn withdraw_from_kamino_handler(ctx: Context<WithdrawFromKamino>, collateral_amount: u64) -> Result<()> {
    require!(collateral_amount > 0, YieldVaultError::ZeroWithdrawal);
    
    let vault = &mut ctx.accounts.vault;
    
    // Build signer seeds for vault PDA
    let token_mint = vault.token_mint;
    let bump = vault.bump;
    let seeds = &[
        VAULT_SEED,
        token_mint.as_ref(),
        &[bump],
    ];
    let signer_seeds = &[&seeds[..]];
    
    // Get balance before to calculate actual liquidity received
    let balance_before = ctx.accounts.vault_token_account.amount;
    
    // Perform CPI to Kamino
    let cpi_accounts = RedeemReserveCollateralAccounts {
        owner: vault.to_account_info(),
        source_collateral: ctx.accounts.kamino_collateral_account.to_account_info(),
        destination_liquidity: ctx.accounts.vault_token_account.to_account_info(),
        reserve: ctx.accounts.kamino_reserve.to_account_info(),
        reserve_collateral_mint: ctx.accounts.reserve_collateral_mint.to_account_info(),
        reserve_liquidity_supply: ctx.accounts.reserve_liquidity_supply.to_account_info(),
        lending_market: ctx.accounts.lending_market.to_account_info(),
        lending_market_authority: ctx.accounts.lending_market_authority.to_account_info(),
        token_program: ctx.accounts.token_program.to_account_info(),
        klend_program: ctx.accounts.klend_program.to_account_info(),
    };
    
    kamino_cpi::redeem_reserve_collateral(cpi_accounts, collateral_amount, signer_seeds)?;
    
    // Reload account to get new balance
    ctx.accounts.vault_token_account.reload()?;
    let balance_after = ctx.accounts.vault_token_account.amount;
    let liquidity_received = balance_after.saturating_sub(balance_before);
    
    // Update vault state - reduce deployed amount
    // Note: liquidity_received may be > original deployed amount due to yield
    vault.deployed_to_kamino = vault.deployed_to_kamino.saturating_sub(
        liquidity_received.min(vault.deployed_to_kamino)
    );
    
    msg!(
        "Withdrew {} collateral, received {} liquidity. Remaining deployed: {}",
        collateral_amount,
        liquidity_received,
        vault.deployed_to_kamino
    );
    
    Ok(())
}


use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::constants::{VAULT_SEED, USER_DEPOSIT_SEED, VAULT_TOKEN_ACCOUNT_SEED, YIELD_INDEX_SCALE};
use crate::state::{Vault, UserDeposit};
use crate::errors::YieldVaultError;

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.token_mint.as_ref()],
        bump = vault.bump,
    )]
    pub vault: Account<'info, Vault>,
    
    #[account(
        init_if_needed,
        payer = user,
        space = 8 + UserDeposit::INIT_SPACE,
        seeds = [USER_DEPOSIT_SEED, vault.key().as_ref(), user.key().as_ref()],
        bump,
    )]
    pub user_deposit: Account<'info, UserDeposit>,
    
    #[account(
        mut,
        constraint = user_token_account.mint == vault.token_mint,
        constraint = user_token_account.owner == user.key(),
    )]
    pub user_token_account: Account<'info, TokenAccount>,
    
    #[account(
        mut,
        seeds = [VAULT_TOKEN_ACCOUNT_SEED, vault.key().as_ref()],
        bump,
        constraint = vault_token_account.key() == vault.vault_token_account,
    )]
    pub vault_token_account: Account<'info, TokenAccount>,
    
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn deposit_handler(ctx: Context<Deposit>, amount: u64) -> Result<()> {
    require!(amount > 0, YieldVaultError::ZeroDeposit);
    
    let vault = &mut ctx.accounts.vault;
    let user_deposit = &mut ctx.accounts.user_deposit;
    
    // Initialize user deposit if this is the first deposit
    if user_deposit.deposited_amount == 0 && user_deposit.owner == Pubkey::default() {
        user_deposit.owner = ctx.accounts.user.key();
        user_deposit.vault = vault.key();
        user_deposit.yield_index_at_deposit = vault.yield_index;
        user_deposit.bump = ctx.bumps.user_deposit;
    }
    
    // Update user deposit (handles yield accrual internally)
    user_deposit.add_deposit(amount, vault.yield_index, YIELD_INDEX_SCALE);
    
    // Update vault total deposits
    vault.total_deposits = vault.total_deposits.saturating_add(amount);
    
    // Transfer tokens from user to vault
    let cpi_accounts = Transfer {
        from: ctx.accounts.user_token_account.to_account_info(),
        to: ctx.accounts.vault_token_account.to_account_info(),
        authority: ctx.accounts.user.to_account_info(),
    };
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts);
    
    token::transfer(cpi_ctx, amount)?;
    
    msg!(
        "User {} deposited {} tokens. Total deposit: {}",
        ctx.accounts.user.key(),
        amount,
        user_deposit.deposited_amount
    );
    
    Ok(())
}


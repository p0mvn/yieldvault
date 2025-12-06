use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::constants::{VAULT_SEED, USER_DEPOSIT_SEED, VAULT_TOKEN_ACCOUNT_SEED, YIELD_INDEX_SCALE};
use crate::state::{Vault, UserDeposit};
use crate::errors::YieldVaultError;

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.token_mint.as_ref()],
        bump = vault.bump,
    )]
    pub vault: Account<'info, Vault>,
    
    #[account(
        mut,
        seeds = [USER_DEPOSIT_SEED, vault.key().as_ref(), user.key().as_ref()],
        bump = user_deposit.bump,
        constraint = user_deposit.owner == user.key(),
        constraint = user_deposit.vault == vault.key(),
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
}

pub fn withdraw_handler(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
    require!(amount > 0, YieldVaultError::ZeroWithdrawal);
    
    let vault = &mut ctx.accounts.vault;
    let user_deposit = &mut ctx.accounts.user_deposit;
    
    // Calculate how much the user can actually withdraw
    let total_claimable = user_deposit.calculate_total_claimable(vault.yield_index, YIELD_INDEX_SCALE);
    require!(total_claimable > 0, YieldVaultError::InsufficientBalance);
    
    // Process withdrawal (caps at total claimable)
    let withdraw_amount = user_deposit.withdraw(amount, vault.yield_index, YIELD_INDEX_SCALE);
    
    // Check if we have enough idle funds
    let idle_balance = ctx.accounts.vault_token_account.amount;
    require!(
        idle_balance >= withdraw_amount,
        YieldVaultError::InsufficientIdleFunds
    );
    
    // Update vault total deposits (subtract the principal portion)
    // Note: yield portion doesn't come from total_deposits
    let principal_portion = withdraw_amount.min(
        total_claimable.saturating_sub(
            user_deposit.calculate_yield(vault.yield_index, YIELD_INDEX_SCALE)
        )
    );
    vault.total_deposits = vault.total_deposits.saturating_sub(principal_portion);
    
    // Transfer tokens from vault to user
    let token_mint = vault.token_mint;
    let bump = vault.bump;
    
    let seeds = &[
        VAULT_SEED,
        token_mint.as_ref(),
        &[bump],
    ];
    let signer_seeds = &[&seeds[..]];
    
    let cpi_accounts = Transfer {
        from: ctx.accounts.vault_token_account.to_account_info(),
        to: ctx.accounts.user_token_account.to_account_info(),
        authority: vault.to_account_info(),
    };
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer_seeds);
    
    token::transfer(cpi_ctx, withdraw_amount)?;
    
    msg!(
        "User {} withdrew {} tokens. Remaining deposit: {}",
        ctx.accounts.user.key(),
        withdraw_amount,
        user_deposit.deposited_amount
    );
    
    Ok(())
}


use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::constants::{VAULT_SEED, VAULT_TOKEN_ACCOUNT_SEED};
use crate::state::Vault;
use crate::errors::YieldVaultError;

#[derive(Accounts)]
pub struct ClaimAdminCommission<'info> {
    #[account(
        constraint = admin.key() == vault.admin @ YieldVaultError::UnauthorizedVaultAdmin
    )]
    pub admin: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.token_mint.as_ref()],
        bump = vault.bump,
    )]
    pub vault: Account<'info, Vault>,
    
    /// Vault's token account (source of commission)
    #[account(
        mut,
        seeds = [VAULT_TOKEN_ACCOUNT_SEED, vault.key().as_ref()],
        bump,
        constraint = vault_token_account.key() == vault.vault_token_account,
    )]
    pub vault_token_account: Account<'info, TokenAccount>,
    
    /// Admin's token account to receive commission
    #[account(
        mut,
        constraint = admin_token_account.mint == vault.token_mint,
        constraint = admin_token_account.owner == admin.key(),
    )]
    pub admin_token_account: Account<'info, TokenAccount>,
    
    pub token_program: Program<'info, Token>,
}

pub fn claim_admin_commission_handler(ctx: Context<ClaimAdminCommission>) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    
    let commission_amount = vault.pending_admin_commission;
    require!(commission_amount > 0, YieldVaultError::NoCommissionToClaim);
    
    // Check we have enough idle funds to pay commission
    let idle_balance = ctx.accounts.vault_token_account.amount;
    require!(
        idle_balance >= commission_amount,
        YieldVaultError::InsufficientIdleFunds
    );
    
    // Reset pending commission before transfer
    vault.pending_admin_commission = 0;
    
    // Transfer commission to admin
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
        to: ctx.accounts.admin_token_account.to_account_info(),
        authority: vault.to_account_info(),
    };
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer_seeds);
    
    token::transfer(cpi_ctx, commission_amount)?;
    
    msg!(
        "Admin {} claimed {} commission",
        ctx.accounts.admin.key(),
        commission_amount
    );
    
    Ok(())
}


use anchor_lang::prelude::*;
use anchor_lang::solana_program::{instruction::Instruction, program::invoke_signed};

/// Kamino kLend Program ID (mainnet)
pub const KLEND_PROGRAM_ID: Pubkey = pubkey!("KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD");

/// Instruction discriminators for Kamino kLend
/// These are the first 8 bytes of the SHA256 hash of the instruction name
pub mod discriminators {
    /// deposit_reserve_liquidity instruction discriminator
    pub const DEPOSIT_RESERVE_LIQUIDITY: [u8; 8] = [0x9e, 0x9c, 0x54, 0x37, 0x48, 0x83, 0xfc, 0x32];
    
    /// redeem_reserve_collateral instruction discriminator  
    pub const REDEEM_RESERVE_COLLATERAL: [u8; 8] = [0x89, 0x5e, 0x1c, 0x52, 0x15, 0x8c, 0xc7, 0xe9];
    
    /// refresh_reserve instruction discriminator
    pub const REFRESH_RESERVE: [u8; 8] = [0x02, 0xe1, 0x3c, 0x8e, 0x54, 0x7e, 0x38, 0x9c];
}

/// Account indices for deposit_reserve_liquidity instruction
pub struct DepositReserveLiquidityAccounts<'info> {
    /// User/owner of the liquidity
    pub owner: AccountInfo<'info>,
    /// Source liquidity token account (user's tokens)
    pub source_liquidity: AccountInfo<'info>,
    /// Destination collateral token account (receives cTokens)
    pub destination_collateral: AccountInfo<'info>,
    /// Reserve account
    pub reserve: AccountInfo<'info>,
    /// Reserve liquidity supply token account
    pub reserve_liquidity_supply: AccountInfo<'info>,
    /// Reserve collateral mint
    pub reserve_collateral_mint: AccountInfo<'info>,
    /// Lending market account
    pub lending_market: AccountInfo<'info>,
    /// Lending market authority (PDA)
    pub lending_market_authority: AccountInfo<'info>,
    /// Token program
    pub token_program: AccountInfo<'info>,
    /// Klend program
    pub klend_program: AccountInfo<'info>,
}

/// Account indices for redeem_reserve_collateral instruction
pub struct RedeemReserveCollateralAccounts<'info> {
    /// User/owner
    pub owner: AccountInfo<'info>,
    /// Source collateral token account (cTokens to burn)
    pub source_collateral: AccountInfo<'info>,
    /// Destination liquidity token account (receives underlying)
    pub destination_liquidity: AccountInfo<'info>,
    /// Reserve account
    pub reserve: AccountInfo<'info>,
    /// Reserve collateral mint
    pub reserve_collateral_mint: AccountInfo<'info>,
    /// Reserve liquidity supply token account
    pub reserve_liquidity_supply: AccountInfo<'info>,
    /// Lending market account
    pub lending_market: AccountInfo<'info>,
    /// Lending market authority (PDA)
    pub lending_market_authority: AccountInfo<'info>,
    /// Token program
    pub token_program: AccountInfo<'info>,
    /// Klend program
    pub klend_program: AccountInfo<'info>,
}

/// Invoke deposit_reserve_liquidity on Kamino kLend
pub fn deposit_reserve_liquidity<'info>(
    accounts: DepositReserveLiquidityAccounts<'info>,
    amount: u64,
    signer_seeds: &[&[&[u8]]],
) -> Result<()> {
    let mut data = Vec::with_capacity(16);
    data.extend_from_slice(&discriminators::DEPOSIT_RESERVE_LIQUIDITY);
    data.extend_from_slice(&amount.to_le_bytes());
    
    let account_metas = vec![
        AccountMeta::new(accounts.owner.key(), true),
        AccountMeta::new(accounts.source_liquidity.key(), false),
        AccountMeta::new(accounts.destination_collateral.key(), false),
        AccountMeta::new(accounts.reserve.key(), false),
        AccountMeta::new(accounts.reserve_liquidity_supply.key(), false),
        AccountMeta::new(accounts.reserve_collateral_mint.key(), false),
        AccountMeta::new_readonly(accounts.lending_market.key(), false),
        AccountMeta::new_readonly(accounts.lending_market_authority.key(), false),
        AccountMeta::new_readonly(accounts.token_program.key(), false),
    ];
    
    let ix = Instruction {
        program_id: KLEND_PROGRAM_ID,
        accounts: account_metas,
        data,
    };
    
    let account_infos = vec![
        accounts.owner,
        accounts.source_liquidity,
        accounts.destination_collateral,
        accounts.reserve,
        accounts.reserve_liquidity_supply,
        accounts.reserve_collateral_mint,
        accounts.lending_market,
        accounts.lending_market_authority,
        accounts.token_program,
        accounts.klend_program,
    ];
    
    invoke_signed(&ix, &account_infos, signer_seeds)?;
    
    Ok(())
}

/// Invoke redeem_reserve_collateral on Kamino kLend
pub fn redeem_reserve_collateral<'info>(
    accounts: RedeemReserveCollateralAccounts<'info>,
    collateral_amount: u64,
    signer_seeds: &[&[&[u8]]],
) -> Result<()> {
    let mut data = Vec::with_capacity(16);
    data.extend_from_slice(&discriminators::REDEEM_RESERVE_COLLATERAL);
    data.extend_from_slice(&collateral_amount.to_le_bytes());
    
    let account_metas = vec![
        AccountMeta::new(accounts.owner.key(), true),
        AccountMeta::new(accounts.source_collateral.key(), false),
        AccountMeta::new(accounts.destination_liquidity.key(), false),
        AccountMeta::new(accounts.reserve.key(), false),
        AccountMeta::new(accounts.reserve_collateral_mint.key(), false),
        AccountMeta::new(accounts.reserve_liquidity_supply.key(), false),
        AccountMeta::new_readonly(accounts.lending_market.key(), false),
        AccountMeta::new_readonly(accounts.lending_market_authority.key(), false),
        AccountMeta::new_readonly(accounts.token_program.key(), false),
    ];
    
    let ix = Instruction {
        program_id: KLEND_PROGRAM_ID,
        accounts: account_metas,
        data,
    };
    
    let account_infos = vec![
        accounts.owner,
        accounts.source_collateral,
        accounts.destination_liquidity,
        accounts.reserve,
        accounts.reserve_collateral_mint,
        accounts.reserve_liquidity_supply,
        accounts.lending_market,
        accounts.lending_market_authority,
        accounts.token_program,
        accounts.klend_program,
    ];
    
    invoke_signed(&ix, &account_infos, signer_seeds)?;
    
    Ok(())
}


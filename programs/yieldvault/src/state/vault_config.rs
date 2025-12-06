use anchor_lang::prelude::*;

use crate::constants::MAX_WHITELISTED_MINTS;

/// Global configuration singleton for the YieldVault protocol
#[account]
#[derive(InitSpace)]
pub struct VaultConfig {
    /// The super admin who can update whitelist and protocol settings
    pub super_admin: Pubkey,
    
    /// Number of whitelisted mints (used to track actual entries)
    pub whitelisted_mint_count: u8,
    
    /// Whitelisted token mints that can have vaults created
    #[max_len(MAX_WHITELISTED_MINTS)]
    pub whitelisted_mints: Vec<Pubkey>,
    
    /// Bump seed for PDA derivation
    pub bump: u8,
}

impl VaultConfig {
    pub fn is_mint_whitelisted(&self, mint: &Pubkey) -> bool {
        self.whitelisted_mints.iter().any(|m| m == mint)
    }
    
    pub fn add_mint(&mut self, mint: Pubkey) -> Result<()> {
        require!(
            !self.is_mint_whitelisted(&mint),
            crate::errors::YieldVaultError::MintAlreadyWhitelisted
        );
        require!(
            (self.whitelisted_mint_count as usize) < MAX_WHITELISTED_MINTS,
            crate::errors::YieldVaultError::WhitelistFull
        );
        
        self.whitelisted_mints.push(mint);
        self.whitelisted_mint_count += 1;
        Ok(())
    }
    
    pub fn remove_mint(&mut self, mint: Pubkey) -> Result<()> {
        let index = self.whitelisted_mints
            .iter()
            .position(|m| m == &mint)
            .ok_or(crate::errors::YieldVaultError::MintNotWhitelisted)?;
        
        self.whitelisted_mints.remove(index);
        self.whitelisted_mint_count -= 1;
        Ok(())
    }
}



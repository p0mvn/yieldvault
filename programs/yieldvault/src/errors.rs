use anchor_lang::prelude::*;

#[error_code]
pub enum YieldVaultError {
    // Config errors (6000-6009)
    #[msg("Mint is already whitelisted")]
    MintAlreadyWhitelisted,
    
    #[msg("Mint is not whitelisted")]
    MintNotWhitelisted,
    
    #[msg("Whitelist is full, cannot add more mints")]
    WhitelistFull,
    
    #[msg("Unauthorized: caller is not the super admin")]
    UnauthorizedSuperAdmin,
    
    // Vault errors (6010-6019)
    #[msg("Unauthorized: caller is not the vault admin")]
    UnauthorizedVaultAdmin,
    
    #[msg("Admin commission exceeds maximum allowed")]
    CommissionTooHigh,
    
    #[msg("Kamino reserve not configured for this vault")]
    KaminoReserveNotSet,
    
    #[msg("Insufficient idle funds in vault")]
    InsufficientIdleFunds,
    
    #[msg("Insufficient funds deployed to Kamino")]
    InsufficientDeployedFunds,
    
    // Deposit/Withdrawal errors (6020-6029)
    #[msg("Deposit amount must be greater than zero")]
    ZeroDeposit,
    
    #[msg("Withdrawal amount must be greater than zero")]
    ZeroWithdrawal,
    
    #[msg("Insufficient balance for withdrawal")]
    InsufficientBalance,
    
    #[msg("No pending admin commission to claim")]
    NoCommissionToClaim,
    
    // Math errors (6030-6039)
    #[msg("Math overflow occurred")]
    MathOverflow,
    
    #[msg("Math underflow occurred")]
    MathUnderflow,
    
    // Kamino errors (6040-6049)
    #[msg("Kamino CPI call failed")]
    KaminoCpiFailed,
    
    #[msg("Invalid Kamino reserve account")]
    InvalidKaminoReserve,
}



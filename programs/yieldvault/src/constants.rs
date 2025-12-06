/// PDA seed for the global vault config
pub const VAULT_CONFIG_SEED: &[u8] = b"vault_config";

/// PDA seed for individual vaults
pub const VAULT_SEED: &[u8] = b"vault";

/// PDA seed for user deposits
pub const USER_DEPOSIT_SEED: &[u8] = b"user_deposit";

/// PDA seed for vault token account
pub const VAULT_TOKEN_ACCOUNT_SEED: &[u8] = b"vault_token";

/// Scale factor for yield index (1e18)
pub const YIELD_INDEX_SCALE: u128 = 1_000_000_000_000_000_000;

/// Initial yield index value (1.0 scaled)
pub const INITIAL_YIELD_INDEX: u128 = YIELD_INDEX_SCALE;

/// Maximum number of whitelisted mints
pub const MAX_WHITELISTED_MINTS: usize = 10;

/// Maximum admin commission in basis points (50% = 5000 bps)
pub const MAX_ADMIN_COMMISSION_BPS: u16 = 5000;

/// Basis points denominator (100% = 10000 bps)
pub const BPS_DENOMINATOR: u16 = 10000;



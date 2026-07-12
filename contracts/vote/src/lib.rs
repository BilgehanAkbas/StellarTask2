#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, vec, Address, Env, Map, String, Vec, log};

#[derive(Clone)]
#[contracttype]
pub enum VoteOption {
    Yes,
    No,
}

#[derive(Clone)]
#[contracttype]
pub struct VoteResult {
    pub yes_count: u64,
    pub no_count: u64,
}

const POLL_EVENT: &str = "poll_event";
const VOTES_KEY: &str = "VOTES";
const VOTERS_KEY: &str = "VOTERS";

#[contract]
pub struct VoteContract;

#[contractimpl]
impl VoteContract {
    /// Returns current yes/no counts
    pub fn get_votes(env: Env) -> VoteResult {
        let votes: Map<String, u64> = env
            .storage()
            .persistent()
            .get(&String::from_str(&env, VOTES_KEY))
            .unwrap_or(Map::new(&env));

        let yes_count = votes.get(String::from_str(&env, "yes")).unwrap_or(0);
        let no_count = votes.get(String::from_str(&env, "no")).unwrap_or(0);

        VoteResult { yes_count, no_count }
    }

    /// Cast a vote. Each address can only vote once.
    pub fn vote(env: Env, voter: Address, option: VoteOption) -> VoteResult {
        // Check if voter already voted
        let voters: Map<Address, bool> = env
            .storage()
            .persistent()
            .get(&String::from_str(&env, VOTERS_KEY))
            .unwrap_or(Map::new(&env));

        if voters.contains_key(voter.clone()) {
            log!(&env, "voter already voted");
            panic!("Already voted");
        }

        // Update vote counts
        let mut votes: Map<String, u64> = env
            .storage()
            .persistent()
            .get(&String::from_str(&env, VOTES_KEY))
            .unwrap_or(Map::new(&env));

        match option {
            VoteOption::Yes => {
                let current = votes.get(String::from_str(&env, "yes")).unwrap_or(0);
                votes.set(String::from_str(&env, "yes"), current + 1);
            }
            VoteOption::No => {
                let current = votes.get(String::from_str(&env, "no")).unwrap_or(0);
                votes.set(String::from_str(&env, "no"), current + 1);
            }
        }

        // Mark voter
        let mut new_voters = Map::new(&env);
        for (key, _) in voters.iter() {
            new_voters.set(key, true);
        }
        new_voters.set(voter, true);

        env.storage().persistent().set(&String::from_str(&env, VOTES_KEY), &votes);
        env.storage().persistent().set(&String::from_str(&env, VOTERS_KEY), &new_voters);

        // Emit event for real-time updates
        let yes_count = votes.get(String::from_str(&env, "yes")).unwrap_or(0);
        let no_count = votes.get(String::from_str(&env, "no")).unwrap_or(0);

        let event_data = vec![
            &env,
            yes_count,
            no_count,
        ];
        env.events().publish(
            (symbol_short!("poll"),),
            event_data,
        );

        VoteResult { yes_count, no_count }
    }

    /// Reset the poll (admin-only in production)
    pub fn reset(env: Env) {
        env.storage().persistent().remove(&String::from_str(&env, VOTES_KEY));
        env.storage().persistent().remove(&String::from_str(&env, VOTERS_KEY));
    }
}

mod test;

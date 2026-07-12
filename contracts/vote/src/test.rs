#![cfg(test)]

use super::*;
use soroban_sdk::testutils::{Address as _, Events};
use soroban_sdk::{Address, Env};

#[test]
fn test_initial_votes() {
    let env = Env::default();
    let contract_id = env.register(VoteContract, ());
    let client = VoteContractClient::new(&env, &contract_id);

    let result = client.get_votes();
    assert_eq!(result.yes_count, 0);
    assert_eq!(result.no_count, 0);
}

#[test]
fn test_vote_yes() {
    let env = Env::default();
    let contract_id = env.register(VoteContract, ());
    let client = VoteContractClient::new(&env, &contract_id);

    let voter = Address::generate(&env);

    let result = client.vote(&voter, &VoteOption::Yes);
    assert_eq!(result.yes_count, 1);
    assert_eq!(result.no_count, 0);
}

#[test]
fn test_vote_no() {
    let env = Env::default();
    let contract_id = env.register(VoteContract, ());
    let client = VoteContractClient::new(&env, &contract_id);

    let voter = Address::generate(&env);

    let result = client.vote(&voter, &VoteOption::No);
    assert_eq!(result.yes_count, 0);
    assert_eq!(result.no_count, 1);
}

#[test]
#[should_panic(expected = "Already voted")]
fn test_cannot_vote_twice() {
    let env = Env::default();
    let contract_id = env.register(VoteContract, ());
    let client = VoteContractClient::new(&env, &contract_id);

    let voter = Address::generate(&env);
    client.vote(&voter, &VoteOption::Yes);
    client.vote(&voter, &VoteOption::No);
}

#[test]
fn test_multiple_voters() {
    let env = Env::default();
    let contract_id = env.register(VoteContract, ());
    let client = VoteContractClient::new(&env, &contract_id);

    let voter1 = Address::generate(&env);
    let voter2 = Address::generate(&env);
    let voter3 = Address::generate(&env);

    client.vote(&voter1, &VoteOption::Yes);
    client.vote(&voter2, &VoteOption::Yes);
    client.vote(&voter3, &VoteOption::No);

    let result = client.get_votes();
    assert_eq!(result.yes_count, 2);
    assert_eq!(result.no_count, 1);
}

#[test]
fn test_poll_event_emitted() {
    let env = Env::default();
    let contract_id = env.register(VoteContract, ());
    let client = VoteContractClient::new(&env, &contract_id);

    let voter = Address::generate(&env);
    client.vote(&voter, &VoteOption::Yes);

    let events = env.events().all();
    assert!(!events.is_empty());
}

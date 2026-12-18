"""Web3.py bridge for LoanIntegrity.sol on local Hardhat/EVM node."""

import os
from typing import Any
from web3 import Web3

LOAN_INTEGRITY_ABI = [
    {
        "inputs": [
            {"internalType": "string", "name": "loanId", "type": "string"},
            {"internalType": "address", "name": "borrower", "type": "address"},
            {"internalType": "uint256", "name": "approvedAmount", "type": "uint256"},
        ],
        "name": "approveLoan",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
    },
    {
        "inputs": [
            {"internalType": "string", "name": "loanId", "type": "string"},
            {"internalType": "bytes32", "name": "verificationHash", "type": "bytes32"},
            {"internalType": "bool", "name": "passed", "type": "bool"},
        ],
        "name": "recordVerification",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
    },
    {
        "inputs": [{"internalType": "string", "name": "loanId", "type": "string"}],
        "name": "disburseLoan",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
    },
    {
        "inputs": [
            {"internalType": "string", "name": "loanId", "type": "string"},
            {"internalType": "uint256", "name": "amount", "type": "uint256"},
        ],
        "name": "recordRepayment",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
    },
]


def _get_contract() -> tuple[Web3, Any] | tuple[None, None]:
    rpc_url = os.getenv("EVM_RPC_URL", "").strip()
    contract_addr = os.getenv("LOAN_INTEGRITY_CONTRACT_ADDRESS", "").strip()
    if not rpc_url or not contract_addr:
        return None, None

    w3 = Web3(Web3.HTTPProvider(rpc_url, request_kwargs={"timeout": 5}))
    if not w3.is_connected() or not w3.eth.accounts:
        return None, None

    contract = w3.eth.contract(
        address=Web3.to_checksum_address(contract_addr),
        abi=LOAN_INTEGRITY_ABI,
    )
    return w3, contract


def approve_loan_on_chain(loan_id: str, borrower_address: str, approved_amount_paise: int) -> dict:
    """Call LoanIntegrity.approveLoan when chain integration is enabled."""
    w3, contract = _get_contract()
    if not w3 or not contract:
        return {"chain_mode": "disabled", "tx_hash": None, "receipt": None}

    tx_hash = contract.functions.approveLoan(
        loan_id, Web3.to_checksum_address(borrower_address), approved_amount_paise
    ).transact({"from": w3.eth.accounts[0]})
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash)
    return {"chain_mode": "hardhat", "tx_hash": tx_hash.hex(), "receipt": dict(receipt)}


def record_verification_on_chain(loan_id: str, verification_hash_hex: str, passed: bool) -> dict:
    """Call LoanIntegrity.recordVerification when chain integration is enabled."""
    w3, contract = _get_contract()
    if not w3 or not contract:
        return {"chain_mode": "disabled", "tx_hash": None, "receipt": None}

    digest_bytes = bytes.fromhex(verification_hash_hex.removeprefix("0x"))
    tx_hash = contract.functions.recordVerification(loan_id, digest_bytes, passed).transact(
        {"from": w3.eth.accounts[0]}
    )
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash)
    return {"chain_mode": "hardhat", "tx_hash": tx_hash.hex(), "receipt": dict(receipt)}


def disburse_loan_on_chain(loan_id: str) -> dict:
    """Call LoanIntegrity.disburseLoan when chain integration is enabled."""
    w3, contract = _get_contract()
    if not w3 or not contract:
        return {"chain_mode": "disabled", "tx_hash": None, "receipt": None}

    tx_hash = contract.functions.disburseLoan(loan_id).transact({"from": w3.eth.accounts[0]})
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash)
    return {"chain_mode": "hardhat", "tx_hash": tx_hash.hex(), "receipt": dict(receipt)}


def record_repayment_on_chain(loan_id: str, amount_paise: int) -> dict:
    """Call LoanIntegrity.recordRepayment when chain integration is enabled."""
    w3, contract = _get_contract()
    if not w3 or not contract:
        return {"chain_mode": "disabled", "tx_hash": None, "receipt": None}

    tx_hash = contract.functions.recordRepayment(loan_id, amount_paise).transact(
        {"from": w3.eth.accounts[0]}
    )
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash)
    return {"chain_mode": "hardhat", "tx_hash": tx_hash.hex(), "receipt": dict(receipt)}

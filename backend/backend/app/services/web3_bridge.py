"""Web3.py Smart Contract Bridge for local EVM RPC (Anvil / Hardhat / Ganache) with mock fallback."""

import hashlib
from uuid import UUID
from web3 import Web3

from app.config import get_settings

LENDING_ABI = [
    {
        "inputs": [{"internalType": "string", "name": "loanId", "type": "string"}],
        "name": "disburse",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
    },
    {
        "inputs": [{"internalType": "string", "name": "loanId", "type": "string"}],
        "name": "repay",
        "outputs": [],
        "stateMutability": "payable",
        "type": "function",
    },
]


def _mock_tx_hash(action: str, loan_id: UUID) -> str:
    return "0x" + hashlib.sha256(f"{action}:{loan_id}".encode("utf-8")).hexdigest()


def disburse_on_chain(loan_id: UUID) -> str:
    """Execute `disburse(loanId)` on the local EVM node, or return a deterministic mock tx_hash."""
    settings = get_settings()
    try:
        w3 = Web3(Web3.HTTPProvider(settings.evm_rpc_url, request_kwargs={"timeout": 2}))
        if w3.is_connected() and w3.eth.accounts and settings.lending_contract_address != "0x" + "0" * 40:
            contract = w3.eth.contract(
                address=Web3.to_checksum_address(settings.lending_contract_address),
                abi=LENDING_ABI,
            )
            tx_hash = contract.functions.disburse(str(loan_id)).transact({"from": w3.eth.accounts[0]})
            return tx_hash.hex()
    except Exception:
        pass
    return _mock_tx_hash("disburse", loan_id)


def repay_on_chain(loan_id: UUID, amount: float) -> str:
    """Execute `repay(loanId)` on the local EVM node, or return a deterministic mock tx_hash."""
    settings = get_settings()
    try:
        w3 = Web3(Web3.HTTPProvider(settings.evm_rpc_url, request_kwargs={"timeout": 2}))
        if w3.is_connected() and w3.eth.accounts and settings.lending_contract_address != "0x" + "0" * 40:
            contract = w3.eth.contract(
                address=Web3.to_checksum_address(settings.lending_contract_address),
                abi=LENDING_ABI,
            )
            tx_hash = contract.functions.repay(str(loan_id)).transact(
                {"from": w3.eth.accounts[0], "value": int(amount)}
            )
            return tx_hash.hex()
    except Exception:
        pass
    return _mock_tx_hash(f"repay:{amount}", loan_id)

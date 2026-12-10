// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {MerkleProof} from
    "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

/// @dev Contratto esclusivamente di test per verificare
/// la compatibilità tra StandardMerkleTree e MerkleProof.
contract MerkleProofHarness {
    function verify(
        address account,
        bytes32[] calldata proof,
        bytes32 merkleRoot
    ) external view returns (bool) {
        bytes32 leaf = keccak256(
            bytes.concat(
                keccak256(
                    abi.encode(
                        block.chainid,
                        address(this),
                        account
                    )
                )
            )
        );

        return MerkleProof.verifyCalldata(
            proof,
            merkleRoot,
            leaf
        );
    }
}

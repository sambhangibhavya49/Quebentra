"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Line, Sparkles } from "@react-three/drei";
import * as THREE from "three";

function VaultCore() {
  const groupRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (groupRef.current) {
      // Smooth cursor parallax
      const targetX = state.pointer.y * 0.25;
      const targetY = state.pointer.x * 0.35;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetX,
        0.05
      );
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetY + state.clock.elapsedTime * 0.12,
        0.05
      );
    }
    if (innerRef.current) {
      innerRef.current.rotation.y -= delta * 0.45;
      innerRef.current.rotation.z += delta * 0.2;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.25;
    }
  });

  const nodes: [number, number, number][] = useMemo(
    () => [
      [-2.2, 1.15, 0.4],
      [2.25, 0.9, -0.3],
      [0.0, -1.95, 0.65],
    ],
    []
  );

  const linkPairs: [[number, number, number], [number, number, number]][] = useMemo(
    () => [
      [
        [0, 0, 0],
        nodes[0],
      ],
      [
        [0, 0, 0],
        nodes[1],
      ],
      [
        [0, 0, 0],
        nodes[2],
      ],
      [nodes[0], nodes[1]],
      [nodes[1], nodes[2]],
      [nodes[2], nodes[0]],
    ],
    [nodes]
  );

  return (
    <group ref={groupRef}>
      {/* Central Vault Geometry */}
      <Float speed={1.8} rotationIntensity={0.25} floatIntensity={0.5}>
        <mesh>
          <octahedronGeometry args={[1.05, 0]} />
          <meshStandardMaterial
            color="#0A0F24"
            metalness={0.85}
            roughness={0.2}
            emissive="#2563EB"
            emissiveIntensity={0.35}
          />
        </mesh>
        <mesh ref={innerRef} scale={1.18}>
          <octahedronGeometry args={[1.05, 0]} />
          <meshBasicMaterial color="#06B6D4" wireframe transparent opacity={0.55} />
        </mesh>
      </Float>

      {/* Orbital Verification Ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 3, 0.2, 0]}>
        <torusGeometry args={[1.75, 0.018, 16, 100]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.45} />
      </mesh>

      {/* 3 Verification Pillar Nodes (KFS, Acceptance, Agreement) */}
      {nodes.map((pos, idx) => (
        <Float key={idx} speed={2 + idx * 0.4} rotationIntensity={0.6} floatIntensity={0.6}>
          <mesh position={pos}>
            <boxGeometry args={[0.42, 0.42, 0.42]} />
            <meshStandardMaterial
              color={idx === 1 ? "#06B6D4" : "#2563EB"}
              metalness={0.75}
              roughness={0.25}
              emissive={idx === 1 ? "#06B6D4" : "#2563EB"}
              emissiveIntensity={0.55}
            />
          </mesh>
          <mesh position={pos} scale={1.25}>
            <boxGeometry args={[0.42, 0.42, 0.42]} />
            <meshBasicMaterial color="#CBD5E1" wireframe transparent opacity={0.35} />
          </mesh>
        </Float>
      ))}

      {/* Glowing Blockchain Verification Links */}
      {linkPairs.map((pts, idx) => (
        <Line
          key={idx}
          points={pts}
          color={idx < 3 ? "#06B6D4" : "#3B82F6"}
          lineWidth={1.3}
          transparent
          opacity={0.55}
        />
      ))}
    </group>
  );
}

export default function HeroScene3D() {
  return (
    <div className="h-full w-full">
      <Canvas
        camera={{ position: [0, 0, 5.8], fov: 45 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.6} />
        <pointLight position={[5, 5, 5]} intensity={2.2} color="#38BDF8" />
        <pointLight position={[-5, -4, 3]} intensity={1.6} color="#2563EB" />
        <VaultCore />
        <Sparkles
          count={75}
          scale={7.5}
          size={1.8}
          speed={0.35}
          opacity={0.55}
          color="#22D3EE"
        />
      </Canvas>
    </div>
  );
}

import { Canvas, useThree } from '@react-three/fiber';
import { OrthographicCamera, useTexture } from '@react-three/drei';
import { SRGBColorSpace } from 'three';
import { useEffect } from 'react';
import { tilt, relief } from './terrain-destinations';

interface SceneProps {
  active: boolean;
  onReady: (ready: boolean) => void;
}

function Surface({ onReady }: Pick<SceneProps, 'onReady'>) {
  const [color, height] = useTexture(['/images/relief.webp', '/images/height.png']);
  const { size, gl } = useThree();
  const segments = size.width < 700 ? 300 : 800;

  useEffect(() => {
    const canvas = gl.domElement;
    const lost = () => onReady(false);
    const ready = () => onReady(true);
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', ready);
    ready();
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', ready);
    };
  }, [gl, onReady]);

  return (
    <>
    <OrthographicCamera makeDefault manual left={-500} right={500} top={300} bottom={-300} position={[0,0,900]} far={2000} />
    <mesh rotation-x={-tilt}>
      <planeGeometry args={[1000, 600, segments, segments * 0.6]} />
      {/* The texture already contains directional hillshade from the full resolution DEM. */}
      <meshStandardMaterial map={color} map-colorSpace={SRGBColorSpace} alphaTest={0.5} displacementMap={height}
        displacementScale={relief} roughness={1} metalness={0} />
    </mesh>
    </>
  );
}

export default function TerrainScene({ active, onReady }: SceneProps) {
  return (
    <Canvas orthographic camera={{ position: [0, 0, 900], far: 2000 }}
      dpr={[1, window.innerWidth < 768 ? 1.25 : 1.75]}
      frameloop={active ? 'demand' : 'never'} gl={{ alpha: true, antialias: true }}>
      <ambientLight intensity={2} />
      <directionalLight position={[-3, 5, 6]} intensity={1.7} />
      <Surface onReady={onReady} />
    </Canvas>
  );
}

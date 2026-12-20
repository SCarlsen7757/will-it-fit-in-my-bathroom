import type { RoomConfig } from './features/fit/model';

// All measurements in centimetres. The closet sits against the taller wall.
export const roomConfig = {
  leftHeight: 173,
  rightHeight: 81,
  floorWidth: 92 * 55 / 35, // Inferred from my slope. Replace with your measured width.
  depth: 46,
  // Clear gaps to each floor obstacle from the side wall (offset) and back wall (fromBack).
  // The toilet sits under a skylight. The sloped ceiling limits only the closet.
  obstacles: [
    { type: 'toilet', name: 'Toilet', wall: 'right', offset: 0, width: 71, height: 82, fromBack: 60,
      color: 'cyan', showHitbox: true } // Set to false to hide the dashed outline.
  ]
} satisfies RoomConfig;

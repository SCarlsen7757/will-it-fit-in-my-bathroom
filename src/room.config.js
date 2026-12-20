// All measurements in centimetres. The closet sits against the taller wall.
const roomConfig = {
  leftHeight: 173,
  rightHeight: 81,
  floorWidth: 92 * 55 / 35, // Inferred from my slope. Replace with your measured width.
  depth: 46,
  // Clear gaps to each floor obstacle from the side wall (offset) and back wall (fromBack).
  obstacles: [
    { name: 'Toilet', wall: 'right', offset: 0, width: 71, fromBack: 60 }
  ]
};

if (typeof module !== 'undefined') module.exports = roomConfig;

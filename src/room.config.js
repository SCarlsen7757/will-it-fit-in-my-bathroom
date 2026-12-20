// All measurements in centimetres. The closet sits against the taller wall.
const roomConfig = {
  leftHeight: 173,
  rightHeight: 81,
  floorWidth: 92 * 55 / 35, // Inferred from my slope. Replace with your measured width.
  depth: 46
};

if (typeof module !== 'undefined') module.exports = roomConfig;

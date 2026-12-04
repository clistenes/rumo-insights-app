export function overlapInPeriodAndSectors(left,right){
  const start=Math.max(Date.parse(left.start),Date.parse(right.start));
  const end=Math.min(Date.parse(left.deadline),Date.parse(right.deadline));
  if(!(start<end))return false;
  return !left.sectors.length || !right.sectors.length || left.sectors.some(id=>right.sectors.includes(id));
}

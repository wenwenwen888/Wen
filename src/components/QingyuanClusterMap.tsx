import React from 'react';
import { RegionClusterMap, type RegionClusterMapProps } from './RegionClusterMap';

export const QingyuanClusterMap: React.FC<RegionClusterMapProps> = (props) => (
  <RegionClusterMap mapScope="qingyuan" {...props} />
);

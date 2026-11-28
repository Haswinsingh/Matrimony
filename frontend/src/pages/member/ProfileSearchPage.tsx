import React from 'react';
import { SearchPage } from './SearchPage';

export const ProfileSearchPage: React.FC<{ mode: 'BRIDES' | 'GROOMS' }> = ({ mode }) => (
  <SearchPage defaultLookingFor={mode === 'BRIDES' ? 'BRIDE' : 'GROOM'} />
);

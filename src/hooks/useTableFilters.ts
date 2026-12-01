import { useState, useMemo } from 'react';

const getNestedValue = (obj: any, path: string) => {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, part) => acc && acc[part], obj);
};

export function useTableFilters<T>(data: T[]) {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [showFilters, setShowFilters] = useState(false);

  const filteredData = useMemo(() => {
    return data.filter(item => {
      for (const key of Object.keys(filters)) {
        const filterVal = filters[key];
        if (filterVal) {
          const itemVal = getNestedValue(item, key);
          const stringVal = itemVal !== null && itemVal !== undefined ? String(itemVal).toLowerCase() : '';
          if (!stringVal.includes(filterVal.toLowerCase())) {
            return false;
          }
        }
      }
      return true;
    });
  }, [data, filters]);

  const toggleFilters = () => {
    setShowFilters(prev => !prev);
  };

  const updateFilter = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => setFilters({});

  const hasActiveFilters = Object.values(filters).some(v => v.trim() !== '');

  return {
    filteredData,
    filters,
    showFilters,
    toggleFilters,
    updateFilter,
    clearFilters,
    hasActiveFilters
  };
}

import { useState, useMemo } from 'react';

const getNestedValue = (obj: any, path: string) => {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, part) => acc && acc[part], obj);
};

export function useExcelFilters<T>(data: T[]) {
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [isFilterModeActive, setIsFilterModeActive] = useState(false);

  const toggleFilterMode = () => {
    setIsFilterModeActive(prev => {
      const next = !prev;
      if (!next) {
        setFilters({});
      }
      return next;
    });
  };

  const filteredData = useMemo(() => {
    let result = data.filter(item => {
      for (const key of Object.keys(filters)) {
        const allowedValues = filters[key];
        // If allowedValues is set, it acts as an explicit allow-list.
        // If it's empty, it means nothing is checked -> hide all.
        const itemVal = getNestedValue(item, key);
        const stringVal = itemVal !== null && itemVal !== undefined && String(itemVal).trim() !== '' ? String(itemVal) : '(Blanks)';
        if (!allowedValues.includes(stringVal)) {
          return false;
        }
      }
      return true;
    });

    if (sortConfig) {
      result = [...result].sort((a, b) => {
        const aVal = getNestedValue(a, sortConfig.key);
        const bVal = getNestedValue(b, sortConfig.key);
        const aStr = aVal !== null && aVal !== undefined ? String(aVal).toLowerCase() : '';
        const bStr = bVal !== null && bVal !== undefined ? String(bVal).toLowerCase() : '';
        
        if (aStr < bStr) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aStr > bStr) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [data, filters, sortConfig]);

  const updateFilter = (key: string, selectedValues: string[] | undefined) => {
    setFilters(prev => {
      const newFilters = { ...prev };
      if (selectedValues === undefined) {
        delete newFilters[key]; // no filter = all allowed
      } else {
        newFilters[key] = selectedValues;
      }
      return newFilters;
    });
  };

  const handleSort = (key: string, direction: 'asc' | 'desc') => {
    setSortConfig({ key, direction });
  };

  const getUniqueValues = (key: string): string[] => {
    const values = data.map(item => {
      const val = getNestedValue(item, key);
      return val !== null && val !== undefined && String(val).trim() !== '' ? String(val) : '(Blanks)';
    });
    return Array.from(new Set(values)).sort();
  };

  const clearFilters = () => setFilters({});

  return {
    filteredData,
    filters,
    clearFilters,
    updateFilter,
    sortConfig,
    handleSort,
    getUniqueValues,
    isFilterModeActive,
    toggleFilterMode
  };
}

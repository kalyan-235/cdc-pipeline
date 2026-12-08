
import { useCallback, useEffect, useState } from "react";

export default function useApiData(fetchFunction, dependencies = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async (manual = false) => {
    try {
      if (manual) setRefreshing(true);

      const result = await fetchFunction();

      setData(result);
      setError("");
    } catch (err) {
      console.error("API request failed:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load data."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return {
    data,
    loading,
    refreshing,
    error,
    refresh: () => loadData(true),
  };
}

import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import { fetchHistory, ratePickup, type HistoryItem } from '../../history/api';
import { HistoryCard } from '../../history/HistoryCard';
import { useColors } from '../../theme';
import { Button, ErrorText, Muted } from '../../ui';

export default function HistoryScreen() {
  const { token, user } = useAuth();
  const colors = useColors();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [ratingId, setRatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFirstPage = useCallback(
    async (pullToRefresh = false) => {
      if (!token) return;
      if (pullToRefresh) setRefreshing(true);
      setError(null);
      try {
        const page = await fetchHistory(token);
        setItems(page.items);
        setNextBefore(page.nextBefore);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load your past pickups.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    loadFirstPage();
  }, [loadFirstPage]);

  async function loadMore() {
    if (!token || !nextBefore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await fetchHistory(token, nextBefore);
      setItems((current) => [...current, ...page.items]);
      setNextBefore(page.nextBefore);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load more.');
    } finally {
      setLoadingMore(false);
    }
  }

  async function rate(id: string, score: number) {
    if (!token) return;
    setRatingId(id);
    setError(null);
    try {
      await ratePickup(token, id, score);
      // Show the new rating without reloading the whole list
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, rating: { ...item.rating, given: score } } : item
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your rating.');
      // For example "You already rated this pickup": reload to show the truth
      loadFirstPage();
    } finally {
      setRatingId(null);
    }
  }

  if (!user) return null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadFirstPage(true)}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={<ErrorText message={error} />}
        renderItem={({ item }) => (
          <HistoryCard
            item={item}
            role={user.role}
            busy={ratingId === item.id}
            onRate={(score) => rate(item.id, score)}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingTop: 48, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <View style={{ paddingTop: 48 }}>
              <Muted center>
                No past pickups yet. Finished, cancelled, and unmatched requests will appear here.
              </Muted>
            </View>
          )
        }
        ListFooterComponent={
          nextBefore ? (
            <Button title="Load more" variant="secondary" onPress={loadMore} loading={loadingMore} />
          ) : undefined
        }
      />
    </View>
  );
}

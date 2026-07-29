import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { dataApi } from '../services/dataApi.js';
import { useAuth } from './AuthContext.jsx';

const AppDataContext = createContext(null);

export function AppDataProvider({ children }) {
  const { user } = useAuth();
  const [ingredients, setIngredients] = useState([]);
  const [requests, setRequests] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [purchaseReceipts, setPurchaseReceipts] = useState([]);
  const [users, setUsers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [systemHealth, setSystemHealth] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!user) {
      setIngredients([]);
      setRequests([]);
      setSuppliers([]);
      setPurchaseOrders([]);
      setPurchaseReceipts([]);
      setUsers([]);
      setActivities([]);
      return;
    }

    if (!silent) setLoading(true);
    setError('');
    try {
      const [ingredientItems, requestItems, supplierItems, orderItems, receiptItems] = await Promise.all([
        dataApi.listIngredients(user),
        dataApi.listRequests(user),
        dataApi.listSuppliers(user),
        dataApi.listPurchaseOrders(user),
        dataApi.listPurchaseReceipts(user),
      ]);
      setIngredients(ingredientItems);
      setRequests(requestItems);
      setSuppliers(supplierItems);
      setPurchaseOrders(orderItems);
      setPurchaseReceipts(receiptItems);

      if (user.role === 'admin' || user.role === 'super_admin') {
        const [userItems, activityItems, health] = await Promise.all([
          dataApi.listUsers(user),
          dataApi.listActivity(user),
          dataApi.health(),
        ]);
        setUsers(userItems);
        setActivities(activityItems);
        setSystemHealth(health);
      } else {
        setUsers([]);
        setActivities([]);
      }
    } catch (caught) {
      setError(caught.message || 'Could not load data.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!user) return undefined;
    const timer = window.setInterval(() => refresh({ silent: true }), 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh({ silent: true });
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user, refresh]);

  async function addIngredient(input) {
    const item = await dataApi.createIngredient(input, user);
    setIngredients((current) => [...current, item]);
    return item;
  }

  async function archiveIngredient(id) {
    const item = await dataApi.setIngredientArchived(id, true, user);
    setIngredients((current) => current.map((ingredient) => (ingredient.id === id ? item : ingredient)));
  }

  async function restoreIngredient(id) {
    const item = await dataApi.setIngredientArchived(id, false, user);
    setIngredients((current) => current.map((ingredient) => (ingredient.id === id ? item : ingredient)));
  }

  async function addRequest(input) {
    const request = await dataApi.createRequest(input, user);
    setRequests((current) => [request, ...current]);
    return request;
  }

  async function editRequest(id, input) {
    const updated = await dataApi.updateRequest(id, input, user);
    setRequests((current) => current.map((request) => (request.id === id ? updated : request)));
    return updated;
  }

  async function updateRequestStatus(id, status) {
    const updated = await dataApi.updateRequestStatus(id, status, user);
    setRequests((current) => current.map((request) => (request.id === id ? updated : request)));
    return updated;
  }

  async function deleteRequest(id) {
    await dataApi.deleteRequest(id, user);
    setRequests((current) => current.filter((request) => request.id !== id));
  }

  async function addSupplier(input) {
    const supplier = await dataApi.createSupplier(input, user);
    setSuppliers((current) => [...current, supplier]);
    return supplier;
  }

  async function updateSupplierActive(id, active) {
    const updated = await dataApi.setSupplierActive(id, active, user);
    setSuppliers((current) => current.map((supplier) => supplier.id === id ? updated : supplier));
    return updated;
  }

  async function placePurchaseOrder(requestId, input) {
    const order = await dataApi.createPurchaseOrder(requestId, input, user);
    setPurchaseOrders((current) => [order, ...current]);
    setRequests((current) => current.map((request) => request.id === requestId
      ? { ...request, status: 'ordered', updatedAt: order.orderedAt }
      : request));
    return order;
  }

  async function receivePurchaseOrder(orderId, input) {
    const result = await dataApi.receivePurchaseOrder(orderId, input, user);
    setPurchaseOrders((current) => current.map((order) => order.id === orderId ? result.order : order));
    setPurchaseReceipts((current) => [result.receipt, ...current]);
    if (result.order.status === 'received') {
      setRequests((current) => current.map((request) => request.id === result.order.requestId
        ? { ...request, status: 'received', updatedAt: result.order.receivedAt }
        : request));
    }
    return result;
  }

  async function cancelPurchaseOrder(orderId) {
    const updated = await dataApi.cancelPurchaseOrder(orderId, user);
    setPurchaseOrders((current) => current.map((order) => order.id === orderId ? updated : order));
    setRequests((current) => current.map((request) => request.id === updated.requestId
      ? { ...request, status: 'needed', updatedAt: updated.updatedAt }
      : request));
    return updated;
  }

  async function addUser(input) {
    const created = await dataApi.createUser(input, user);
    setUsers((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  }

  async function updateUser(id, patch) {
    const updated = await dataApi.updateUser(id, patch, user);
    setUsers((current) => current.map((item) => item.id === id ? updated : item));
    return updated;
  }

  async function resetDemoData() {
    await dataApi.reset(user);
    await refresh();
  }

  const value = useMemo(
    () => ({
      ingredients,
      requests,
      suppliers,
      purchaseOrders,
      purchaseReceipts,
      users,
      activities,
      systemHealth,
      loading,
      error,
      refresh,
      addIngredient,
      archiveIngredient,
      restoreIngredient,
      addRequest,
      editRequest,
      updateRequestStatus,
      deleteRequest,
      addSupplier,
      updateSupplierActive,
      placePurchaseOrder,
      receivePurchaseOrder,
      cancelPurchaseOrder,
      addUser,
      updateUser,
      resetDemoData,
    }),
    [
      ingredients,
      requests,
      suppliers,
      purchaseOrders,
      purchaseReceipts,
      users,
      activities,
      systemHealth,
      loading,
      error,
      refresh,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData must be used inside AppDataProvider');
  return value;
}

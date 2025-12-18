import { Routes, Route } from 'react-router-dom'; // rutas   
import Layout from '@/Layout';
import Dashboard from '@/pages/Dashboard';
import Home from '@/pages/Home';
import POS from '@/pages/POS';
import Sales from '@/pages/Sales';
import Products from '@/pages/Products';
import Inventory from '@/pages/Inventory';
import Staff from '@/pages/Staff';
import { Toaster } from 'sonner'; // notificaciones 

function App() {
  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/pos" element={<POS />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/products" element={<Products />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/staff" element={<Staff />} />
        </Route>
      </Routes>
      <Toaster />
    </>
  );
}

export default App;

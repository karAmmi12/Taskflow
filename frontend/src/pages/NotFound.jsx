import { Link } from 'react-router-dom';
import { Home, ArrowLeft } from 'lucide-react';
import Navbar from '../components/Layout/Navbar';
import useAuthStore from '../store/authStore';

const NotFound = () => {
  const { isAuthenticated } = useAuthStore();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      {/* Navbar uniquement si connecté */}
      {isAuthenticated && <Navbar />}
      
      <div className="flex items-center justify-center min-h-screen px-4">
        <div className="text-center max-w-md">
          {/* 404 */}
          <h1 className="text-6xl font-bold text-slate-400 dark:text-slate-500 mb-4">
            404
          </h1>
          
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-2">
            Page non trouvée
          </h2>
          
          <p className="text-slate-600 dark:text-slate-400 mb-8">
            La page que vous recherchez n'existe pas.
          </p>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to={isAuthenticated ? "/home" : "/login"}
              className="inline-flex items-center px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-lg transition-colors"
            >
              <Home className="w-5 h-5 mr-2" />
              {isAuthenticated ? "Accueil" : "Connexion"}
            </Link>
            
            <button
              onClick={() => window.history.back()}
              className="inline-flex items-center px-6 py-3 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 font-medium rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Retour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
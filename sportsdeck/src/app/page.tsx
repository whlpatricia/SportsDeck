import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import SportsSoccerIcon from '@mui/icons-material/SportsSoccer';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-50 dark:bg-zinc-900 p-8">
      <Box className="bg-white dark:bg-zinc-800 rounded-2xl shadow-xl p-10 max-w-2xl w-full text-center border border-gray-100 dark:border-zinc-700">
        <div className="flex justify-center mb-6 text-emerald-500">
          <SportsSoccerIcon sx={{ fontSize: 64 }} />
        </div>
        
        <Typography variant="h3" component="h1" gutterBottom className="font-bold text-gray-900 dark:text-white">
          Welcome to SportsDeck
        </Typography>
        
        <Typography variant="body1" className="text-gray-600 dark:text-gray-300 mb-8 max-w-lg mx-auto">
          The ultimate hub for sports fans. Frontend initialization is complete. 
          Ready to start building the application step-by-step!
        </Typography>
        
        <div className="flex gap-4 justify-center">
          <Button variant="contained" color="primary" size="large" className="bg-emerald-500 hover:bg-emerald-600 shadow-md hover:shadow-lg transition-all">
            Get Started
          </Button>
          <Button variant="outlined" color="secondary" size="large" className="border-blue-500 text-blue-500 hover:bg-blue-50">
            Learn More
          </Button>
        </div>
      </Box>
    </main>
  );
}

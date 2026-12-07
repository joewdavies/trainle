import { render } from 'preact';
import { App } from './App';
import './styles.css';

const root = document.getElementById('root')!;
root.textContent = '';
render(<App />, root);

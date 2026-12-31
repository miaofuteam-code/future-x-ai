import legacy from '../../backend/worker.js';
import {buildStaging} from './staging.mjs';
export default buildStaging({delegate:legacy});

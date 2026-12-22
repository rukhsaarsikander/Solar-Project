<?php
return ['allow_pending_feeder_verification' => filter_var(env('ALLOW_PENDING_FEEDER_VERIFICATION', true), FILTER_VALIDATE_BOOL)];

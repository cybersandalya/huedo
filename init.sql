\getenv app_password LOTOS_DB_PASSWORD
CREATE ROLE lotos LOGIN PASSWORD :'app_password';
ALTER DATABASE lotos OWNER TO lotos;

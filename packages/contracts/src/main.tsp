import "@typespec/http";
import "./common.tsp";
import "./auth.tsp";
import "./public.tsp";
import "./learner.tsp";
import "./admin-content.tsp";
import "./admin-stats.tsp";

using Http;

@service(#{ title: "Univerwin Academy API" })
namespace Univerwin;

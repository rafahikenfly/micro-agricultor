import { useAuth } from "../../../services/auth/authContext";
import SVGEntidade from "../../../services/svg/SVGEntidade";
import { useMapaEngine } from "../MapaEngine";

export default function MapaHorta ({horta, svgRef, gRef}) {
  const { user } = useAuth();
  const { setShowContextMenu } = useMapaEngine();

  return (
    <SVGEntidade
      entidade={horta}
      style={{opacity: 0.50}}
      eventos={{
        onClick: (evt)=>{
          evt.stopPropagation();
          setShowContextMenu(false);
        },
      }}
      />
    )
}